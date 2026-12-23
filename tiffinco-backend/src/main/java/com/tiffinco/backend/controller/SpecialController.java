package com.tiffinco.backend.controller;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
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
import com.tiffinco.backend.entity.DailySpecial;
import com.tiffinco.backend.entity.FoodItem;
import com.tiffinco.backend.entity.Restaurant;
import com.tiffinco.backend.entity.User;
import com.tiffinco.backend.repository.CartItemRepository;
import com.tiffinco.backend.repository.DailySpecialRepository;
import com.tiffinco.backend.repository.FoodItemRepository;
import com.tiffinco.backend.repository.RestaurantRepository;
import com.tiffinco.backend.service.AuthHelperService;

@RestController
@RequestMapping("/api/specials")
public class SpecialController {

    private final DailySpecialRepository specialRepo;
    private final FoodItemRepository foodRepo;
    private final RestaurantRepository restaurantRepo;
    private final CartItemRepository cartRepo;
    private final AuthHelperService authHelper;

    public SpecialController(
            DailySpecialRepository specialRepo,
            FoodItemRepository foodRepo,
            RestaurantRepository restaurantRepo,
            CartItemRepository cartRepo,
            AuthHelperService authHelper) {
        this.specialRepo = specialRepo;
        this.foodRepo = foodRepo;
        this.restaurantRepo = restaurantRepo;
        this.cartRepo = cartRepo;
        this.authHelper = authHelper;
    }

    @GetMapping({ "", "/today" })
    public List<Map<String, Object>> getTodaysSpecials(@RequestParam(required = false) String date) {
        LocalDate target = LocalDate.now();
        if (date != null && !date.isBlank()) {
            try {
                LocalDate parsed = LocalDate.parse(date.trim());
                if (!parsed.isBefore(LocalDate.now())) {
                    target = parsed;
                }
            } catch (Exception ignored) {
            }
        }

        Map<String, FoodItem> foodMap = foodRepo.findAll().stream()
                .collect(Collectors.toMap(FoodItem::getId, f -> f, (a, b) -> a));
        Map<String, Restaurant> restMap = restaurantRepo.findAll().stream()
                .collect(Collectors.toMap(Restaurant::getId, r -> r, (a, b) -> a));

        return specialRepo.findBySpecialDateOrderByCreatedAtDesc(target).stream()
                .filter(DailySpecial::isAvailable)
                .filter(ds -> {
                    String rid = ds.getRestaurantId();
                    if (rid == null && ds.getFoodItemId() != null && foodMap.containsKey(ds.getFoodItemId())) {
                        rid = foodMap.get(ds.getFoodItemId()).getRestaurantId();
                    }
                    Restaurant r = rid != null ? restMap.get(rid) : null;
                    return r == null || (r.isApproved() && r.isActive());
                })
                .map(ds -> enrichSpecial(ds, foodMap, restMap))
                .toList();
    }

    @PostMapping("/{id}/reserve")
    @Transactional
    public Map<String, Object> reserveSpecial(
            @PathVariable String id,
            @RequestBody(required = false) Map<String, Object> body,
            Authentication auth) {
        User user = authHelper.requireUser(auth);
        if (!user.isApproved()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your account is awaiting admin approval");
        }

        DailySpecial ds = specialRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Special dish not found"));

        if (!ds.isAvailable() || ds.getSpecialDate().isBefore(LocalDate.now())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This special is no longer available");
        }

        int qty = 1;
        if (body != null && body.get("quantity") != null) {
            qty = Math.max(1, Integer.parseInt(body.get("quantity").toString()));
        }

        if (ds.getAvailablePortions() < qty) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This special is sold out");
        }

        FoodItem linkedFood = ds.getFoodItemId() != null ? foodRepo.findById(ds.getFoodItemId()).orElse(null) : null;
        if (linkedFood == null) {
            BigDecimal baseSpecialPrice = ds.getSpecialPrice() != null ? ds.getSpecialPrice() : BigDecimal.ZERO;
            BigDecimal backingPrice = baseSpecialPrice.compareTo(BigDecimal.ZERO) > 0
                    ? baseSpecialPrice.multiply(BigDecimal.valueOf(1.1)).setScale(2, RoundingMode.HALF_UP)
                    : BigDecimal.ONE;

            // Create a backing food item if standalone special so it enters the standard cart/checkout flow cleanly
            linkedFood = new FoodItem();
            linkedFood.setName(ds.getDishName() != null ? ds.getDishName() : "Today's Special");
            linkedFood.setDescription(ds.getDescription() != null ? ds.getDescription() : "Chef's daily special");
            linkedFood.setPrice(backingPrice.doubleValue());
            linkedFood.setImageUrl(ds.getImageUrl());
            linkedFood.setRestaurantId(ds.getRestaurantId());
            linkedFood.setAvailable(true);
            linkedFood.setVegetarian(true);
            linkedFood = foodRepo.saveAndFlush(linkedFood);

            ds.setFoodItemId(linkedFood.getId());
            ds = specialRepo.saveAndFlush(ds);
        }

        // Enforce single-restaurant cart
        List<CartItem> existingCart = cartRepo.findByUserIdOrderByCreatedAtAsc(user.getId());
        for (CartItem ci : existingCart) {
            if (ci.getFoodItem() != null
                    && ci.getFoodItem().getRestaurantId() != null
                    && linkedFood.getRestaurantId() != null
                    && !ci.getFoodItem().getRestaurantId().equals(linkedFood.getRestaurantId())) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Your cart already has items from another kitchen. Clear your cart first to reserve this special.");
            }
        }

        ds.setAvailablePortions(ds.getAvailablePortions() - qty);
        specialRepo.save(ds);

        final FoodItem foodForCart = linkedFood;
        CartItem cartItem = cartRepo.findByUserIdAndFoodItemId(user.getId(), foodForCart.getId())
                .orElseGet(() -> {
                    CartItem created = new CartItem();
                    created.setUserId(user.getId());
                    created.setFoodItem(foodForCart);
                    created.setQuantity(0);
                    return created;
                });
        cartItem.setQuantity(cartItem.getQuantity() + qty);
        cartRepo.save(cartItem);

        return Map.of(
                "success", true,
                "specialId", ds.getId(),
                "foodItemId", foodForCart.getId(),
                "remainingPortions", ds.getAvailablePortions()
        );
    }

    public static Map<String, Object> enrichSpecial(
            DailySpecial ds,
            Map<String, FoodItem> foodMap,
            Map<String, Restaurant> restMap) {
        FoodItem food = ds.getFoodItemId() != null ? foodMap.get(ds.getFoodItemId()) : null;
        String rid = ds.getRestaurantId() != null ? ds.getRestaurantId() : (food != null ? food.getRestaurantId() : null);
        Restaurant rest = rid != null ? restMap.get(rid) : null;

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", ds.getId());
        m.put("foodId", ds.getFoodItemId());
        m.put("foodItemId", ds.getFoodItemId());
        m.put("restaurantId", rid);
        m.put("restaurantName", rest != null ? rest.getName() : "Local Kitchen");
        m.put("dishName", ds.getDishName() != null ? ds.getDishName() : (food != null ? food.getName() : "Daily Special"));
        m.put("description", ds.getDescription() != null ? ds.getDescription() : (food != null ? food.getDescription() : ""));
        m.put("imageUrl", ds.getImageUrl() != null ? ds.getImageUrl() : (food != null ? food.getImageUrl() : null));
        m.put("specialDate", ds.getSpecialDate().toString());
        m.put("specialPrice", ds.getSpecialPrice());
        m.put("totalPortions", ds.getTotalPortions());
        m.put("remainingPortions", ds.getAvailablePortions());
        m.put("availablePortions", ds.getAvailablePortions());
        m.put("isSoldOut", !ds.isAvailable() || ds.getAvailablePortions() <= 0);
        m.put("available", ds.isAvailable());
        m.put("preorderEnabled", ds.isPreorderEnabled());
        m.put("startTime", ds.getStartTime());
        m.put("endTime", ds.getEndTime());
        return m;
    }
}
