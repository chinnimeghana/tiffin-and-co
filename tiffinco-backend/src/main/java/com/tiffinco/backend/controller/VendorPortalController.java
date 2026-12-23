package com.tiffinco.backend.controller;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import com.tiffinco.backend.entity.Category;
import com.tiffinco.backend.entity.DailySpecial;
import com.tiffinco.backend.entity.FoodItem;
import com.tiffinco.backend.entity.LastMinuteDeal;
import com.tiffinco.backend.entity.Order;
import com.tiffinco.backend.entity.OrderItem;
import com.tiffinco.backend.entity.Restaurant;
import com.tiffinco.backend.entity.User;
import com.tiffinco.backend.entity.VendorApplication;
import com.tiffinco.backend.repository.CategoryRepository;
import com.tiffinco.backend.repository.CustomerSubscriptionRepository;
import com.tiffinco.backend.repository.DailySpecialRepository;
import com.tiffinco.backend.repository.FoodItemRepository;
import com.tiffinco.backend.repository.LastMinuteDealRepository;
import com.tiffinco.backend.repository.OrderItemRepository;
import com.tiffinco.backend.repository.OrderRepository;
import com.tiffinco.backend.repository.RestaurantRepository;
import com.tiffinco.backend.repository.VendorApplicationRepository;
import com.tiffinco.backend.service.AuthHelperService;
import com.tiffinco.backend.service.OrderService;

@RestController
@RequestMapping("/api/vendor")
public class VendorPortalController {

    private final AuthHelperService authHelper;
    private final RestaurantRepository restaurantRepo;
    private final VendorApplicationRepository vendorAppRepo;
    private final FoodItemRepository foodRepo;
    private final CategoryRepository categoryRepo;
    private final OrderRepository orderRepo;
    private final OrderItemRepository orderItemRepo;
    private final DailySpecialRepository specialRepo;
    private final LastMinuteDealRepository dealRepo;
    private final CustomerSubscriptionRepository subRepo;
    private final OrderService orderService;

    public VendorPortalController(
            AuthHelperService authHelper,
            RestaurantRepository restaurantRepo,
            VendorApplicationRepository vendorAppRepo,
            FoodItemRepository foodRepo,
            CategoryRepository categoryRepo,
            OrderRepository orderRepo,
            OrderItemRepository orderItemRepo,
            DailySpecialRepository specialRepo,
            LastMinuteDealRepository dealRepo,
            CustomerSubscriptionRepository subRepo,
            OrderService orderService) {
        this.authHelper = authHelper;
        this.restaurantRepo = restaurantRepo;
        this.vendorAppRepo = vendorAppRepo;
        this.foodRepo = foodRepo;
        this.categoryRepo = categoryRepo;
        this.orderRepo = orderRepo;
        this.orderItemRepo = orderItemRepo;
        this.specialRepo = specialRepo;
        this.dealRepo = dealRepo;
        this.subRepo = subRepo;
        this.orderService = orderService;
    }

    @GetMapping("/dashboard")
    public Map<String, Object> dashboard(Authentication auth) {
        User user = authHelper.requireUser(auth);
        List<VendorApplication> apps = vendorAppRepo.findByUserIdOrderByAppliedAtDesc(user.getId());
        Restaurant rest = restaurantRepo.findFirstByOwnerUserIdOrderByCreatedAtDesc(user.getId()).orElse(null);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("applications", apps);
        result.put("restaurant", rest);

        if (rest == null) {
            result.put("foodsCount", 0);
            result.put("ordersCount", 0);
            result.put("pendingOrdersCount", 0);
            result.put("totalRevenue", 0.0);
            result.put("topDishes", List.of());
            return result;
        }

        List<FoodItem> foods = foodRepo.findByRestaurantId(rest.getId());
        List<Order> orders = orderRepo.findByRestaurantIdOrderByCreatedAtDesc(rest.getId());
        double revenue = orders.stream()
                .filter(o -> !"CANCELLED".equals(o.getOrderStatus()))
                .mapToDouble(o -> o.getTotalAmount() != null ? o.getTotalAmount() : 0.0)
                .sum();
        long pendingCount = orders.stream()
                .filter(o -> List.of("PLACED", "CONFIRMED", "PREPARING").contains(o.getOrderStatus()))
                .count();

        // Demand insights: top ordered dishes for this vendor
        Map<String, Integer> dishCounts = new HashMap<>();
        for (Order o : orders) {
            if ("CANCELLED".equals(o.getOrderStatus())) continue;
            for (OrderItem oi : orderItemRepo.findByOrderId(o.getId())) {
                dishCounts.merge(oi.getFoodNameSnapshot(), oi.getQuantity(), Integer::sum);
            }
        }
        List<Map<String, Object>> topDishes = dishCounts.entrySet().stream()
                .sorted(Map.Entry.<String, Integer>comparingByValue(Comparator.reverseOrder()))
                .limit(5)
                .map(e -> Map.<String, Object>of("name", e.getKey(), "quantitySold", e.getValue()))
                .toList();

        result.put("foodsCount", foods.size());
        result.put("ordersCount", orders.size());
        result.put("pendingOrdersCount", pendingCount);
        result.put("totalRevenue", Math.round(revenue * 100.0) / 100.0);
        result.put("topDishes", topDishes);
        result.put("subscriptionsCount", subRepo.findByRestaurantIdOrderByCreatedAtDesc(rest.getId()).size());
        return result;
    }

    @PatchMapping("/restaurant")
    @Transactional
    public Restaurant updateMyRestaurant(@RequestBody Map<String, Object> body, Authentication auth) {
        User user = authHelper.requireUser(auth);
        Restaurant rest = authHelper.requireOwnRestaurant(user);

        if (body.get("name") != null && !body.get("name").toString().isBlank()) {
            rest.setName(body.get("name").toString().trim());
        }
        if (body.containsKey("description")) {
            rest.setDescription(body.get("description") != null ? body.get("description").toString() : "");
        }
        if (body.containsKey("cuisine")) {
            rest.setCuisine(body.get("cuisine") != null ? body.get("cuisine").toString() : "");
        }
        if (body.containsKey("address") && body.get("address") != null && !body.get("address").toString().isBlank()) {
            rest.setAddress(body.get("address").toString().trim());
        }
        if (body.containsKey("contactNumber")) {
            rest.setContactNumber(body.get("contactNumber") != null ? body.get("contactNumber").toString() : null);
        }
        if (body.containsKey("serviceArea")) {
            rest.setServiceArea(body.get("serviceArea") != null ? body.get("serviceArea").toString() : null);
        }
        if (body.containsKey("operatingHours")) {
            rest.setOperatingHours(body.get("operatingHours") != null ? body.get("operatingHours").toString() : null);
        }
        if (body.containsKey("deliveryOptions")) {
            rest.setDeliveryOptions(body.get("deliveryOptions") != null ? body.get("deliveryOptions").toString() : null);
        }
        if (body.containsKey("imageUrl")) {
            rest.setImageUrl(body.get("imageUrl") != null && !body.get("imageUrl").toString().isBlank()
                    ? body.get("imageUrl").toString().trim()
                    : null);
        }
        if (body.containsKey("active") && body.get("active") != null) {
            rest.setActive(Boolean.parseBoolean(body.get("active").toString()));
        }
        return restaurantRepo.save(rest);
    }

    @GetMapping("/foods")
    public List<Map<String, Object>> myFoods(Authentication auth) {
        User user = authHelper.requireUser(auth);
        Restaurant rest = authHelper.requireOwnRestaurant(user);
        Map<String, Category> catMap = categoryRepo.findAll().stream()
                .collect(Collectors.toMap(Category::getId, c -> c, (a, b) -> a));
        return foodRepo.findByRestaurantId(rest.getId()).stream()
                .map(f -> FoodController.enrichFood(f, catMap, Map.of(rest.getId(), rest)))
                .toList();
    }

    @PostMapping("/foods")
    public FoodItem addMyFood(@RequestBody Map<String, Object> body, Authentication auth) {
        User user = authHelper.requireUser(auth);
        Restaurant rest = authHelper.requireOwnRestaurant(user);

        String name = body.get("name") != null ? body.get("name").toString().trim() : "";
        if (name.length() < 2) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Dish name must be at least 2 characters");
        }
        double price = body.get("price") != null ? Double.parseDouble(body.get("price").toString()) : 0.0;
        if (price <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Price must be greater than 0");
        }

        FoodItem item = new FoodItem();
        item.setName(name);
        item.setPrice(price);
        item.setDescription(body.get("description") != null ? body.get("description").toString() : "");
        item.setImageUrl(body.get("imageUrl") != null && !body.get("imageUrl").toString().isBlank()
                ? body.get("imageUrl").toString().trim() : null);
        item.setCategoryId(body.get("categoryId") != null && !body.get("categoryId").toString().isBlank()
                ? body.get("categoryId").toString().trim() : null);
        item.setRestaurantId(rest.getId());
        item.setVegetarian(body.get("vegetarian") == null || Boolean.parseBoolean(body.get("vegetarian").toString()));
        item.setAvailable(body.get("available") == null || Boolean.parseBoolean(body.get("available").toString()));
        item.setDietaryTags(body.get("dietaryTags") != null ? body.get("dietaryTags").toString() : null);
        item.setAllergens(body.get("allergens") != null ? body.get("allergens").toString() : null);
        if (body.get("prepTimeMins") != null && !body.get("prepTimeMins").toString().isBlank()) {
            item.setPrepTimeMins(Integer.parseInt(body.get("prepTimeMins").toString()));
        }
        return foodRepo.save(item);
    }

    @PatchMapping("/foods/{id}")
    public FoodItem updateMyFood(@PathVariable String id, @RequestBody Map<String, Object> body, Authentication auth) {
        User user = authHelper.requireUser(auth);
        Restaurant rest = authHelper.requireOwnRestaurant(user);
        FoodItem item = foodRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Food item not found"));
        if (!rest.getId().equals(item.getRestaurantId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only manage your own kitchen's menu");
        }

        if (body.get("name") != null && !body.get("name").toString().isBlank()) {
            item.setName(body.get("name").toString().trim());
        }
        if (body.get("price") != null && !body.get("price").toString().isBlank()) {
            double p = Double.parseDouble(body.get("price").toString());
            if (p <= 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Price must be > 0");
            item.setPrice(p);
        }
        if (body.containsKey("description")) {
            item.setDescription(body.get("description") != null ? body.get("description").toString() : "");
        }
        if (body.containsKey("imageUrl")) {
            item.setImageUrl(body.get("imageUrl") != null && !body.get("imageUrl").toString().isBlank()
                    ? body.get("imageUrl").toString().trim() : null);
        }
        if (body.containsKey("categoryId")) {
            item.setCategoryId(body.get("categoryId") != null && !body.get("categoryId").toString().isBlank()
                    ? body.get("categoryId").toString().trim() : null);
        }
        if (body.containsKey("vegetarian") && body.get("vegetarian") != null) {
            item.setVegetarian(Boolean.parseBoolean(body.get("vegetarian").toString()));
        }
        if (body.containsKey("available") && body.get("available") != null) {
            item.setAvailable(Boolean.parseBoolean(body.get("available").toString()));
        }
        if (body.containsKey("dietaryTags")) {
            item.setDietaryTags(body.get("dietaryTags") != null ? body.get("dietaryTags").toString() : null);
        }
        if (body.containsKey("allergens")) {
            item.setAllergens(body.get("allergens") != null ? body.get("allergens").toString() : null);
        }
        return foodRepo.save(item);
    }

    @DeleteMapping("/foods/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteMyFood(@PathVariable String id, Authentication auth) {
        User user = authHelper.requireUser(auth);
        Restaurant rest = authHelper.requireOwnRestaurant(user);
        FoodItem item = foodRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Food item not found"));
        if (!rest.getId().equals(item.getRestaurantId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only delete your own kitchen's menu items");
        }
        foodRepo.delete(item);
    }

    @GetMapping("/orders")
    public List<Map<String, Object>> myOrders(Authentication auth) {
        User user = authHelper.requireUser(auth);
        Restaurant rest = authHelper.requireOwnRestaurant(user);
        return orderRepo.findByRestaurantIdOrderByCreatedAtDesc(rest.getId()).stream()
                .map(o -> {
                    Map<String, Object> m = orderService.enrichOrder(o);
                    m.put("items", orderItemRepo.findByOrderId(o.getId()));
                    return m;
                })
                .toList();
    }

    @PatchMapping("/orders/{id}/status")
    public Map<String, Object> updateMyOrderStatus(
            @PathVariable String id,
            @RequestBody Map<String, Object> body,
            Authentication auth) {
        User user = authHelper.requireUser(auth);
        Restaurant rest = authHelper.requireOwnRestaurant(user);
        Order order = orderRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
        if (!rest.getId().equals(order.getRestaurantId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This order does not belong to your kitchen");
        }

        if (body.get("deliveryPersonName") != null) {
            order.setDeliveryPersonName(body.get("deliveryPersonName").toString().trim());
        }
        if (body.get("deliveryPersonPhone") != null) {
            order.setDeliveryPersonPhone(body.get("deliveryPersonPhone").toString().trim());
        }
        if (body.get("containerReturned") != null) {
            order.setContainerReturned(Boolean.parseBoolean(body.get("containerReturned").toString()));
        }
        orderRepo.save(order);

        if (body.get("status") != null && !body.get("status").toString().isBlank()) {
            order = orderService.updateStatus(order, body.get("status").toString(), true);
        }
        return orderService.enrichOrder(order);
    }

    @GetMapping("/specials")
    public List<Map<String, Object>> mySpecials(Authentication auth) {
        User user = authHelper.requireUser(auth);
        Restaurant rest = authHelper.requireOwnRestaurant(user);
        Map<String, FoodItem> foodMap = foodRepo.findByRestaurantId(rest.getId()).stream()
                .collect(Collectors.toMap(FoodItem::getId, f -> f, (a, b) -> a));
        return specialRepo.findByRestaurantIdOrderBySpecialDateDescCreatedAtDesc(rest.getId()).stream()
                .map(ds -> SpecialController.enrichSpecial(ds, foodMap, Map.of(rest.getId(), rest)))
                .toList();
    }

    @PostMapping("/specials")
    public DailySpecial createMySpecial(@RequestBody Map<String, Object> body, Authentication auth) {
        User user = authHelper.requireUser(auth);
        Restaurant rest = authHelper.requireOwnRestaurant(user);

        String dishName = body.get("dishName") != null ? body.get("dishName").toString().trim() : "";
        String foodItemId = body.get("foodItemId") != null && !body.get("foodItemId").toString().isBlank()
                ? body.get("foodItemId").toString().trim() : null;
        if (foodItemId != null) {
            FoodItem f = foodRepo.findById(foodItemId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Dish not found"));
            if (!rest.getId().equals(f.getRestaurantId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not your dish");
            }
            if (dishName.isEmpty()) dishName = f.getName();
        }
        if (dishName.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Special dish name is required");
        }

        BigDecimal price = new BigDecimal(body.get("specialPrice").toString());
        int portions = body.get("availablePortions") != null
                ? Math.max(0, Integer.parseInt(body.get("availablePortions").toString())) : 20;

        DailySpecial ds = new DailySpecial();
        ds.setRestaurantId(rest.getId());
        ds.setFoodItemId(foodItemId);
        ds.setDishName(dishName);
        ds.setDescription(body.get("description") != null ? body.get("description").toString() : "");
        ds.setImageUrl(body.get("imageUrl") != null && !body.get("imageUrl").toString().isBlank()
                ? body.get("imageUrl").toString().trim() : null);
        ds.setSpecialDate(body.get("specialDate") != null && !body.get("specialDate").toString().isBlank()
                ? LocalDate.parse(body.get("specialDate").toString()) : LocalDate.now());
        ds.setSpecialPrice(price);
        ds.setTotalPortions(portions);
        ds.setAvailablePortions(portions);
        ds.setStartTime(body.get("startTime") != null ? body.get("startTime").toString() : null);
        ds.setEndTime(body.get("endTime") != null ? body.get("endTime").toString() : null);
        ds.setPreorderEnabled(body.get("preorderEnabled") != null && Boolean.parseBoolean(body.get("preorderEnabled").toString()));
        ds.setAvailable(body.get("available") == null || Boolean.parseBoolean(body.get("available").toString()));
        return specialRepo.save(ds);
    }

    @PatchMapping("/specials/{id}")
    public DailySpecial updateMySpecial(@PathVariable String id, @RequestBody Map<String, Object> body, Authentication auth) {
        User user = authHelper.requireUser(auth);
        Restaurant rest = authHelper.requireOwnRestaurant(user);
        DailySpecial ds = specialRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Special not found"));
        if (!rest.getId().equals(ds.getRestaurantId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not your special");
        }
        if (body.get("availablePortions") != null) {
            ds.setAvailablePortions(Math.max(0, Integer.parseInt(body.get("availablePortions").toString())));
        }
        if (body.get("specialPrice") != null) {
            ds.setSpecialPrice(new BigDecimal(body.get("specialPrice").toString()));
        }
        if (body.containsKey("available") && body.get("available") != null) {
            ds.setAvailable(Boolean.parseBoolean(body.get("available").toString()));
        }
        return specialRepo.save(ds);
    }

    @GetMapping("/deals")
    public List<Map<String, Object>> myDeals(Authentication auth) {
        User user = authHelper.requireUser(auth);
        Restaurant rest = authHelper.requireOwnRestaurant(user);
        return dealRepo.findByRestaurantIdOrderByCreatedAtDesc(rest.getId()).stream()
                .map(d -> DealController.enrichDeal(d, Map.of(rest.getId(), rest)))
                .toList();
    }

    @PostMapping("/deals")
    public LastMinuteDeal createMyDeal(@RequestBody Map<String, Object> body, Authentication auth) {
        User user = authHelper.requireUser(auth);
        Restaurant rest = authHelper.requireOwnRestaurant(user);

        String title = body.get("title") != null ? body.get("title").toString().trim() : "";
        if (title.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Deal title is required");
        BigDecimal orig = new BigDecimal(body.get("originalPrice").toString());
        BigDecimal disc = new BigDecimal(body.get("discountedPrice").toString());
        if (disc.compareTo(orig) >= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Discounted price must be less than original price");
        }
        int portions = body.get("remainingPortions") != null
                ? Math.max(1, Integer.parseInt(body.get("remainingPortions").toString())) : 5;
        int hours = body.get("hoursValid") != null
                ? Math.max(1, Integer.parseInt(body.get("hoursValid").toString())) : 3;

        LastMinuteDeal deal = new LastMinuteDeal();
        deal.setRestaurantId(rest.getId());
        deal.setTitle(title);
        deal.setDescription(body.get("description") != null ? body.get("description").toString() : "");
        deal.setImageUrl(body.get("imageUrl") != null ? body.get("imageUrl").toString() : null);
        deal.setOriginalPrice(orig);
        deal.setDiscountedPrice(disc);
        deal.setTotalPortions(portions);
        deal.setRemainingPortions(portions);
        deal.setExpiresAt(LocalDateTime.now().plusHours(hours));
        deal.setActive(true);
        return dealRepo.save(deal);
    }
}
