package com.tiffinco.backend.controller;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import com.tiffinco.backend.entity.Category;
import com.tiffinco.backend.entity.FoodItem;
import com.tiffinco.backend.entity.Restaurant;
import com.tiffinco.backend.repository.CategoryRepository;
import com.tiffinco.backend.repository.FoodItemRepository;
import com.tiffinco.backend.repository.RestaurantRepository;

@RestController
@RequestMapping("/api/foods")
public class FoodController {

    private final FoodItemRepository foodRepo;
    private final CategoryRepository categoryRepo;
    private final RestaurantRepository restaurantRepo;

    public FoodController(
            FoodItemRepository foodRepo,
            CategoryRepository categoryRepo,
            RestaurantRepository restaurantRepo) {
        this.foodRepo = foodRepo;
        this.categoryRepo = categoryRepo;
        this.restaurantRepo = restaurantRepo;
    }

    @GetMapping
    public List<Map<String, Object>> getFoods(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String categoryId,
            @RequestParam(required = false) String restaurantId,
            @RequestParam(required = false) Boolean veg,
            @RequestParam(required = false) Boolean availableOnly,
            @RequestParam(required = false) String dietary,
            @RequestParam(required = false) String excludeAllergen) {

        Map<String, Category> catMap = categoryRepo.findAll().stream()
                .collect(Collectors.toMap(Category::getId, c -> c, (a, b) -> a));
        Map<String, Restaurant> restMap = restaurantRepo.findAll().stream()
                .collect(Collectors.toMap(Restaurant::getId, r -> r, (a, b) -> a));
        Set<String> approvedRestIds = restMap.values().stream()
                .filter(Restaurant::isApproved)
                .map(Restaurant::getId)
                .collect(Collectors.toSet());

        String catFilter = categoryId != null && !categoryId.isBlank() ? categoryId : category;
        String queryLower = q != null ? q.trim().toLowerCase(Locale.ROOT) : "";
        String dietaryUpper = dietary != null ? dietary.trim().toUpperCase(Locale.ROOT) : "";
        String allergenUpper = excludeAllergen != null ? excludeAllergen.trim().toUpperCase(Locale.ROOT) : "";

        return foodRepo.findAll().stream()
                .filter(f -> f.getRestaurantId() == null || approvedRestIds.contains(f.getRestaurantId()))
                .filter(f -> !Boolean.TRUE.equals(availableOnly) || Boolean.TRUE.equals(f.getAvailable()))
                .filter(f -> catFilter == null || catFilter.isBlank() || catFilter.equals(f.getCategoryId()))
                .filter(f -> restaurantId == null || restaurantId.isBlank() || restaurantId.equals(f.getRestaurantId()))
                .filter(f -> !Boolean.TRUE.equals(veg) || Boolean.TRUE.equals(f.getVegetarian()))
                .filter(f -> queryLower.isEmpty()
                        || (f.getName() != null && f.getName().toLowerCase(Locale.ROOT).contains(queryLower))
                        || (f.getDescription() != null && f.getDescription().toLowerCase(Locale.ROOT).contains(queryLower)))
                .filter(f -> dietaryUpper.isEmpty()
                        || (f.getDietaryTags() != null && f.getDietaryTags().toUpperCase(Locale.ROOT).contains(dietaryUpper)))
                .filter(f -> allergenUpper.isEmpty()
                        || f.getAllergens() == null
                        || !f.getAllergens().toUpperCase(Locale.ROOT).contains(allergenUpper))
                .map(f -> enrichFood(f, catMap, restMap))
                .toList();
    }

    @GetMapping("/{id}")
    public Map<String, Object> getFoodById(@PathVariable String id) {
        FoodItem f = foodRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Food item not found"));
        Map<String, Category> catMap = categoryRepo.findAll().stream()
                .collect(Collectors.toMap(Category::getId, c -> c, (a, b) -> a));
        Map<String, Restaurant> restMap = restaurantRepo.findAll().stream()
                .collect(Collectors.toMap(Restaurant::getId, r -> r, (a, b) -> a));
        return enrichFood(f, catMap, restMap);
    }

    public static Map<String, Object> enrichFood(
            FoodItem f,
            Map<String, Category> catMap,
            Map<String, Restaurant> restMap) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", f.getId());
        m.put("name", f.getName());
        m.put("description", f.getDescription() != null ? f.getDescription() : "");
        m.put("price", f.getPrice());
        m.put("imageUrl", f.getImageUrl());
        m.put("available", Boolean.TRUE.equals(f.getAvailable()));
        m.put("vegetarian", Boolean.TRUE.equals(f.getVegetarian()));
        m.put("isVeg", Boolean.TRUE.equals(f.getVegetarian()));
        m.put("categoryId", f.getCategoryId());
        Category cat = f.getCategoryId() != null ? catMap.get(f.getCategoryId()) : null;
        m.put("categoryName", cat != null ? cat.getName() : null);
        m.put("restaurantId", f.getRestaurantId());
        Restaurant rest = f.getRestaurantId() != null ? restMap.get(f.getRestaurantId()) : null;
        m.put("restaurantName", rest != null ? rest.getName() : null);
        m.put("vendorType", rest != null && rest.getVendorType() != null ? rest.getVendorType().name() : null);
        m.put("restaurantActive", rest == null || rest.isActive());
        m.put("dietaryTags", f.getDietaryTags());
        m.put("allergens", f.getAllergens());
        m.put("prepTimeMins", f.getPrepTimeMins());
        return m;
    }
}
