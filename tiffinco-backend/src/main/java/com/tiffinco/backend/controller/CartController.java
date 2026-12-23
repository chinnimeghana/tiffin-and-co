package com.tiffinco.backend.controller;

import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import com.tiffinco.backend.entity.CartItem;
import com.tiffinco.backend.entity.FoodItem;
import com.tiffinco.backend.entity.Restaurant;
import com.tiffinco.backend.entity.User;
import com.tiffinco.backend.repository.CartItemRepository;
import com.tiffinco.backend.repository.FoodItemRepository;
import com.tiffinco.backend.repository.RestaurantRepository;
import com.tiffinco.backend.service.AuthHelperService;

@RestController
@RequestMapping("/api/cart")
public class CartController {

    private final CartItemRepository cartRepo;
    private final FoodItemRepository foodRepo;
    private final RestaurantRepository restaurantRepo;
    private final AuthHelperService authHelper;

    public CartController(
            CartItemRepository cartRepo,
            FoodItemRepository foodRepo,
            RestaurantRepository restaurantRepo,
            AuthHelperService authHelper) {
        this.cartRepo = cartRepo;
        this.foodRepo = foodRepo;
        this.restaurantRepo = restaurantRepo;
        this.authHelper = authHelper;
    }

    @GetMapping
    public List<CartItem> getCart(Authentication auth) {
        User user = authHelper.requireUser(auth);
        return cartRepo.findByUserIdOrderByCreatedAtAsc(user.getId());
    }

    @PostMapping("/items")
    public CartItem addItem(@RequestBody Map<String, Object> body, Authentication auth) {
        User user = authHelper.requireUser(auth);
        if (!user.isApproved()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your account is awaiting admin approval");
        }

        String foodItemId = body.get("foodItemId") != null ? body.get("foodItemId").toString() : null;
        int quantity = body.get("quantity") != null ? Integer.parseInt(body.get("quantity").toString()) : 1;

        if (foodItemId == null || foodItemId.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "foodItemId is required");
        }

        FoodItem food = foodRepo.findById(foodItemId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Food item not found"));

        if (!Boolean.TRUE.equals(food.getAvailable())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, food.getName() + " is currently sold out");
        }

        if (food.getRestaurantId() != null) {
            Restaurant rest = restaurantRepo.findById(food.getRestaurantId()).orElse(null);
            if (rest != null && (!rest.isApproved() || !rest.isActive())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, rest.getName() + " is currently closed");
            }
        }

        List<CartItem> existingLines = cartRepo.findByUserIdOrderByCreatedAtAsc(user.getId());
        for (CartItem line : existingLines) {
            if (line.getFoodItem() != null
                    && line.getFoodItem().getRestaurantId() != null
                    && food.getRestaurantId() != null
                    && !line.getFoodItem().getRestaurantId().equals(food.getRestaurantId())) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Your cart contains dishes from another restaurant. Clear your cart first.");
            }
        }

        CartItem item = cartRepo.findByUserIdAndFoodItemId(user.getId(), foodItemId)
                .orElseGet(() -> {
                    CartItem created = new CartItem();
                    created.setUserId(user.getId());
                    created.setFoodItem(food);
                    created.setQuantity(0);
                    return created;
                });

        item.setQuantity(Math.min(50, item.getQuantity() + Math.max(1, quantity)));
        return cartRepo.save(item);
    }

    @PatchMapping("/items/{id}")
    public CartItem updateQuantity(@PathVariable String id, @RequestBody Map<String, Object> body, Authentication auth) {
        User user = authHelper.requireUser(auth);
        CartItem item = cartRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cart item not found"));

        if (!item.getUserId().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not your cart item");
        }

        int quantity = Integer.parseInt(body.get("quantity").toString());
        if (quantity <= 0) {
            cartRepo.delete(item);
            return null;
        }
        item.setQuantity(Math.min(50, quantity));
        return cartRepo.save(item);
    }

    @DeleteMapping("/items/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeItem(@PathVariable String id, Authentication auth) {
        User user = authHelper.requireUser(auth);
        CartItem item = cartRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cart item not found"));

        if (!item.getUserId().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not your cart item");
        }
        cartRepo.delete(item);
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void clearCart(Authentication auth) {
        User user = authHelper.requireUser(auth);
        cartRepo.deleteAll(cartRepo.findByUserIdOrderByCreatedAtAsc(user.getId()));
    }
}
