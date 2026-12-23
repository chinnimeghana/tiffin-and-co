package com.tiffinco.backend.controller;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import com.tiffinco.backend.entity.CartItem;
import com.tiffinco.backend.entity.FoodItem;
import com.tiffinco.backend.entity.LastMinuteDeal;
import com.tiffinco.backend.entity.Restaurant;
import com.tiffinco.backend.entity.User;
import com.tiffinco.backend.repository.CartItemRepository;
import com.tiffinco.backend.repository.FoodItemRepository;
import com.tiffinco.backend.repository.LastMinuteDealRepository;
import com.tiffinco.backend.repository.RestaurantRepository;
import com.tiffinco.backend.service.AuthHelperService;

@RestController
@RequestMapping("/api/deals")
public class DealController {

    private final LastMinuteDealRepository dealRepo;
    private final RestaurantRepository restaurantRepo;
    private final FoodItemRepository foodRepo;
    private final CartItemRepository cartRepo;
    private final AuthHelperService authHelper;

    public DealController(
            LastMinuteDealRepository dealRepo,
            RestaurantRepository restaurantRepo,
            FoodItemRepository foodRepo,
            CartItemRepository cartRepo,
            AuthHelperService authHelper) {
        this.dealRepo = dealRepo;
        this.restaurantRepo = restaurantRepo;
        this.foodRepo = foodRepo;
        this.cartRepo = cartRepo;
        this.authHelper = authHelper;
    }

    @GetMapping({ "", "/last-minute" })
    public List<Map<String, Object>> getActiveDeals() {
        Map<String, Restaurant> restMap = restaurantRepo.findAll().stream()
                .collect(Collectors.toMap(Restaurant::getId, r -> r, (a, b) -> a));
        return dealRepo.findByActiveTrueAndRemainingPortionsGreaterThanAndExpiresAtAfterOrderByExpiresAtAsc(
                        0, LocalDateTime.now())
                .stream()
                .map(d -> enrichDeal(d, restMap))
                .toList();
    }

    @PostMapping("/{id}/claim")
    @Transactional
    public Map<String, Object> claimDeal(@PathVariable String id, Authentication auth) {
        User user = authHelper.requireUser(auth);
        if (!user.isApproved()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your account is awaiting admin approval");
        }

        LastMinuteDeal deal = dealRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Deal not found"));

        if (!deal.isActive() || deal.getRemainingPortions() <= 0 || deal.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This deal has expired or sold out");
        }

        FoodItem food = deal.getFoodItemId() != null ? foodRepo.findById(deal.getFoodItemId()).orElse(null) : null;
        if (food == null) {
            food = new FoodItem();
            food.setName(deal.getTitle() + " (Deal)");
            food.setDescription(deal.getDescription() != null ? deal.getDescription() : "Last-minute surplus deal");
            food.setPrice(deal.getDiscountedPrice().doubleValue());
            food.setImageUrl(deal.getImageUrl());
            food.setRestaurantId(deal.getRestaurantId());
            food.setAvailable(true);
            food.setVegetarian(true);
            food = foodRepo.save(food);
            deal.setFoodItemId(food.getId());
        }

        List<CartItem> existingCart = cartRepo.findByUserIdOrderByCreatedAtAsc(user.getId());
        for (CartItem ci : existingCart) {
            if (ci.getFoodItem() != null
                    && ci.getFoodItem().getRestaurantId() != null
                    && food.getRestaurantId() != null
                    && !ci.getFoodItem().getRestaurantId().equals(food.getRestaurantId())) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Your cart already has items from another kitchen. Clear your cart first to claim this deal.");
            }
        }

        deal.setRemainingPortions(deal.getRemainingPortions() - 1);
        if (deal.getRemainingPortions() <= 0) {
            deal.setActive(false);
        }
        dealRepo.save(deal);

        final FoodItem targetFood = food;
        CartItem cartItem = cartRepo.findByUserIdAndFoodItemId(user.getId(), targetFood.getId())
                .orElseGet(() -> {
                    CartItem created = new CartItem();
                    created.setUserId(user.getId());
                    created.setFoodItem(targetFood);
                    created.setQuantity(0);
                    return created;
                });
        cartItem.setQuantity(cartItem.getQuantity() + 1);
        cartRepo.save(cartItem);

        return Map.of(
                "success", true,
                "dealId", deal.getId(),
                "foodItemId", targetFood.getId(),
                "remainingPortions", deal.getRemainingPortions()
        );
    }

    public static Map<String, Object> enrichDeal(LastMinuteDeal d, Map<String, Restaurant> restMap) {
        Restaurant r = d.getRestaurantId() != null ? restMap.get(d.getRestaurantId()) : null;
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", d.getId());
        m.put("restaurantId", d.getRestaurantId());
        m.put("restaurantName", r != null ? r.getName() : "Tiffin & Co. Kitchen");
        m.put("foodItemId", d.getFoodItemId());
        m.put("title", d.getTitle());
        m.put("description", d.getDescription());
        m.put("imageUrl", d.getImageUrl());
        m.put("originalPrice", d.getOriginalPrice());
        m.put("discountedPrice", d.getDiscountedPrice());
        m.put("totalPortions", d.getTotalPortions());
        m.put("remainingPortions", d.getRemainingPortions());
        m.put("expiresAt", d.getExpiresAt().toString());
        m.put("active", d.isActive());
        return m;
    }
}
