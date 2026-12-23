package com.tiffinco.backend.controller;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import com.tiffinco.backend.entity.Category;
import com.tiffinco.backend.entity.Restaurant;
import com.tiffinco.backend.entity.Review;
import com.tiffinco.backend.entity.User;
import com.tiffinco.backend.repository.CategoryRepository;
import com.tiffinco.backend.repository.FoodItemRepository;
import com.tiffinco.backend.repository.RestaurantRepository;
import com.tiffinco.backend.repository.ReviewRepository;
import com.tiffinco.backend.repository.UserRepository;

@RestController
@RequestMapping("/api/restaurants")
public class RestaurantController {

    private final RestaurantRepository restaurantRepo;
    private final FoodItemRepository foodRepo;
    private final CategoryRepository categoryRepo;
    private final ReviewRepository reviewRepo;
    private final UserRepository userRepo;

    public RestaurantController(
            RestaurantRepository restaurantRepo,
            FoodItemRepository foodRepo,
            CategoryRepository categoryRepo,
            ReviewRepository reviewRepo,
            UserRepository userRepo) {
        this.restaurantRepo = restaurantRepo;
        this.foodRepo = foodRepo;
        this.categoryRepo = categoryRepo;
        this.reviewRepo = reviewRepo;
        this.userRepo = userRepo;
    }

    @GetMapping
    public List<Map<String, Object>> listApprovedRestaurants(
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String cuisine,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Boolean openOnly) {

        String typeUpper = type != null ? type.trim().toUpperCase(Locale.ROOT) : "";
        String cuisineLower = cuisine != null ? cuisine.trim().toLowerCase(Locale.ROOT) : "";
        String qLower = q != null ? q.trim().toLowerCase(Locale.ROOT) : "";

        return restaurantRepo.findByApprovedTrueOrderByNameAsc().stream()
                .filter(r -> !Boolean.TRUE.equals(openOnly) || r.isActive())
                .filter(r -> typeUpper.isEmpty() || "ALL".equals(typeUpper)
                        || (r.getVendorType() != null && r.getVendorType().name().equals(typeUpper)))
                .filter(r -> cuisineLower.isEmpty()
                        || (r.getCuisine() != null && r.getCuisine().toLowerCase(Locale.ROOT).contains(cuisineLower)))
                .filter(r -> qLower.isEmpty()
                        || (r.getName() != null && r.getName().toLowerCase(Locale.ROOT).contains(qLower))
                        || (r.getAddress() != null && r.getAddress().toLowerCase(Locale.ROOT).contains(qLower))
                        || (r.getCuisine() != null && r.getCuisine().toLowerCase(Locale.ROOT).contains(qLower)))
                .map(this::toRestaurantDto)
                .toList();
    }

    @GetMapping("/{id}")
    public Map<String, Object> getRestaurantDetail(@PathVariable String id) {
        Restaurant r = restaurantRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Restaurant not found"));
        if (!r.isApproved()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Restaurant not available");
        }

        Map<String, Category> catMap = categoryRepo.findAll().stream()
                .collect(Collectors.toMap(Category::getId, c -> c, (a, b) -> a));
        Map<String, Restaurant> restMap = Map.of(r.getId(), r);

        List<Map<String, Object>> dishes = foodRepo.findByRestaurantId(r.getId()).stream()
                .map(f -> FoodController.enrichFood(f, catMap, restMap))
                .toList();

        List<Review> reviews = reviewRepo.findByRestaurantIdOrderByCreatedAtDesc(r.getId());
        Map<String, String> userNames = userRepo.findAll().stream()
                .collect(Collectors.toMap(User::getId, User::getFullName, (a, b) -> a));

        List<Map<String, Object>> reviewDtos = reviews.stream().map(rv -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", rv.getId());
            m.put("userName", userNames.getOrDefault(rv.getUserId(), "Customer"));
            m.put("rating", rv.getRating());
            m.put("comment", rv.getComment());
            m.put("createdAt", rv.getCreatedAt() != null ? rv.getCreatedAt().toString() : null);
            return m;
        }).toList();

        Map<String, Object> res = toRestaurantDto(r);
        res.put("dishes", dishes);
        res.put("reviews", reviewDtos);
        return res;
    }

    private Map<String, Object> toRestaurantDto(Restaurant r) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.getId());
        m.put("ownerUserId", r.getOwnerUserId());
        m.put("name", r.getName());
        m.put("description", r.getDescription() != null ? r.getDescription() : "");
        m.put("cuisine", r.getCuisine() != null ? r.getCuisine() : "");
        m.put("imageUrl", r.getImageUrl());
        m.put("address", r.getAddress() != null ? r.getAddress() : "");
        m.put("active", r.isActive());
        m.put("approved", r.isApproved());
        m.put("vendorType", r.getVendorType() != null ? r.getVendorType().name() : "RESTAURANT");
        m.put("contactNumber", r.getContactNumber());
        m.put("serviceArea", r.getServiceArea());
        m.put("operatingHours", r.getOperatingHours());
        m.put("deliveryOptions", r.getDeliveryOptions());
        m.put("ratingAvg", r.getRatingAvg());
        m.put("ratingCount", r.getRatingCount());
        m.put("dishCount", foodRepo.countByRestaurantId(r.getId()));
        return m;
    }
}
