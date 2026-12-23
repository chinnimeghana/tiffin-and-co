package com.tiffinco.backend.controller;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import com.tiffinco.backend.entity.Category;
import com.tiffinco.backend.entity.Coupon;
import com.tiffinco.backend.entity.Coupon.DiscountType;
import com.tiffinco.backend.entity.DailySpecial;
import com.tiffinco.backend.entity.FoodItem;
import com.tiffinco.backend.entity.GroupOrder;
import com.tiffinco.backend.entity.LastMinuteDeal;
import com.tiffinco.backend.entity.LoyaltyConfig;
import com.tiffinco.backend.entity.Order;
import com.tiffinco.backend.entity.Restaurant;
import com.tiffinco.backend.entity.User;
import com.tiffinco.backend.entity.UserRole;
import com.tiffinco.backend.entity.VendorApplication;
import com.tiffinco.backend.repository.CategoryRepository;
import com.tiffinco.backend.repository.CouponRepository;
import com.tiffinco.backend.repository.DailySpecialRepository;
import com.tiffinco.backend.repository.FoodItemRepository;
import com.tiffinco.backend.repository.GroupOrderRepository;
import com.tiffinco.backend.repository.LastMinuteDealRepository;
import com.tiffinco.backend.repository.LoyaltyConfigRepository;
import com.tiffinco.backend.repository.OrderRepository;
import com.tiffinco.backend.repository.RestaurantRepository;
import com.tiffinco.backend.repository.UserRepository;
import com.tiffinco.backend.repository.UserRoleRepository;
import com.tiffinco.backend.repository.VendorApplicationRepository;
import com.tiffinco.backend.repository.WalletTransactionRepository;
import com.tiffinco.backend.service.AuthHelperService;
import com.tiffinco.backend.service.OrderService;
import com.tiffinco.backend.service.VendorService;
import com.tiffinco.backend.service.WalletService;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final UserRepository userRepo;
    private final UserRoleRepository roleRepo;
    private final OrderRepository orderRepo;
    private final FoodItemRepository foodRepo;
    private final CategoryRepository categoryRepo;
    private final RestaurantRepository restaurantRepo;
    private final VendorApplicationRepository vendorAppRepo;
    private final CouponRepository couponRepo;
    private final LoyaltyConfigRepository loyaltyConfigRepo;
    private final WalletTransactionRepository walletTxRepo;
    private final GroupOrderRepository groupOrderRepo;
    private final DailySpecialRepository specialRepo;
    private final LastMinuteDealRepository dealRepo;
    private final AuthHelperService authHelper;
    private final VendorService vendorService;
    private final OrderService orderService;
    private final WalletService walletService;
    private final GroupOrderController groupOrderController;

    public AdminController(
            UserRepository userRepo,
            UserRoleRepository roleRepo,
            OrderRepository orderRepo,
            FoodItemRepository foodRepo,
            CategoryRepository categoryRepo,
            RestaurantRepository restaurantRepo,
            VendorApplicationRepository vendorAppRepo,
            CouponRepository couponRepo,
            LoyaltyConfigRepository loyaltyConfigRepo,
            WalletTransactionRepository walletTxRepo,
            GroupOrderRepository groupOrderRepo,
            DailySpecialRepository specialRepo,
            LastMinuteDealRepository dealRepo,
            AuthHelperService authHelper,
            VendorService vendorService,
            OrderService orderService,
            WalletService walletService,
            GroupOrderController groupOrderController) {
        this.userRepo = userRepo;
        this.roleRepo = roleRepo;
        this.orderRepo = orderRepo;
        this.foodRepo = foodRepo;
        this.categoryRepo = categoryRepo;
        this.restaurantRepo = restaurantRepo;
        this.vendorAppRepo = vendorAppRepo;
        this.couponRepo = couponRepo;
        this.loyaltyConfigRepo = loyaltyConfigRepo;
        this.walletTxRepo = walletTxRepo;
        this.groupOrderRepo = groupOrderRepo;
        this.specialRepo = specialRepo;
        this.dealRepo = dealRepo;
        this.authHelper = authHelper;
        this.vendorService = vendorService;
        this.orderService = orderService;
        this.walletService = walletService;
        this.groupOrderController = groupOrderController;
    }

    @GetMapping("/stats")
    public Map<String, Object> getStats() {
        List<Order> allOrders = orderRepo.findAllByOrderByCreatedAtDesc();
        double revenue = allOrders.stream()
                .filter(o -> !"CANCELLED".equals(o.getOrderStatus()))
                .mapToDouble(o -> o.getTotalAmount() != null ? o.getTotalAmount() : 0.0)
                .sum();
        long activeOrders = allOrders.stream()
                .filter(o -> !List.of("DELIVERED", "CANCELLED").contains(o.getOrderStatus()))
                .count();
        long pendingApps = vendorAppRepo.findByApplicationStatus(VendorApplication.ApplicationStatus.PENDING).size();

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalUsers", userRepo.count());
        stats.put("totalFoods", foodRepo.count());
        stats.put("totalRestaurants", restaurantRepo.count());
        stats.put("pendingVendorApplications", pendingApps);
        stats.put("totalOrders", allOrders.size());
        stats.put("activeOrders", activeOrders);
        stats.put("totalRevenue", Math.round(revenue * 100.0) / 100.0);
        stats.put("activeCoupons", couponRepo.findByActiveTrueOrderByCreatedAtDesc().size());
        stats.put("totalGroupOrders", groupOrderRepo.count());
        return stats;
    }

    // ---- Users ----
    @GetMapping("/users")
    public List<Map<String, Object>> getAllUsers() {
        return userRepo.findAll().stream().map(u -> {
            List<String> roles = roleRepo.findByUserId(u.getId()).stream()
                    .map(r -> r.getRole().name())
                    .toList();
            String primary = roles.contains("ADMIN") ? "ADMIN" : (roles.contains("VENDOR") ? "VENDOR" : "CUSTOMER");
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", u.getId());
            m.put("fullName", u.getFullName());
            m.put("email", u.getEmail());
            m.put("phone", u.getPhone() != null ? u.getPhone() : "");
            m.put("address", u.getAddress() != null ? u.getAddress() : "");
            m.put("accountType", primary);
            m.put("roles", roles);
            m.put("isAdmin", roles.contains("ADMIN"));
            m.put("approved", u.isApproved());
            m.put("coinBalance", u.getCoinBalance());
            m.put("createdAt", u.getCreatedAt() != null ? u.getCreatedAt().toString() : null);
            return m;
        }).toList();
    }

    @PatchMapping("/users/{id}/toggle-approval")
    public Map<String, Object> toggleApproval(@PathVariable String id) {
        User user = userRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        if (authHelper.isAdmin(id)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Administrator approval cannot be revoked");
        }
        user.setApproved(!user.isApproved());
        userRepo.save(user);
        return Map.of("id", user.getId(), "approved", user.isApproved());
    }

    @DeleteMapping("/users/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteUser(@PathVariable String id, Authentication auth) {
        User current = authHelper.requireUser(auth);
        if (current.getId().equals(id)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot delete your own account");
        }
        if (authHelper.isAdmin(id)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Administrator accounts cannot be deleted");
        }
        User target = userRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        roleRepo.deleteAll(roleRepo.findByUserId(id));
        userRepo.delete(target);
    }

    // ---- Vendors & Restaurants ----
    @GetMapping("/vendors")
    public List<VendorApplication> listVendorApplications() {
        return vendorService.getAllApplications();
    }

    @PutMapping("/vendors/{id}/review")
    public VendorApplication reviewVendor(
            @PathVariable String id,
            @RequestBody Map<String, String> body,
            Authentication auth) {
        User admin = authHelper.requireUser(auth);
        VendorApplication.ApplicationStatus status = VendorApplication.ApplicationStatus.valueOf(
                body.get("status").trim().toUpperCase());
        return vendorService.reviewApplication(id, status, body.get("adminRemarks"), admin.getId());
    }

    @GetMapping("/restaurants")
    public List<Restaurant> listAllRestaurants() {
        return restaurantRepo.findAll();
    }

    @PatchMapping("/restaurants/{id}/toggle-active")
    public Restaurant toggleRestaurantActive(@PathVariable String id) {
        Restaurant r = restaurantRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Restaurant not found"));
        r.setActive(!r.isActive());
        if (r.isActive()) r.setApproved(true);
        return restaurantRepo.save(r);
    }

    // ---- Categories ----
    @GetMapping("/categories")
    public List<Category> listAllCategories() {
        return categoryRepo.findAllByOrderByNameAsc();
    }

    @PostMapping("/categories")
    public ResponseEntity<Category> createCategory(@RequestBody Map<String, Object> body) {
        String name = body.get("name") != null ? body.get("name").toString().trim() : "";
        if (name.length() < 2) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Category name must be at least 2 characters");
        }
        if (categoryRepo.findByNameIgnoreCase(name).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A category with this name already exists");
        }
        Category c = new Category();
        c.setName(name);
        c.setDescription(body.get("description") != null ? body.get("description").toString().trim() : "");
        c.setActive(body.get("active") == null || Boolean.parseBoolean(body.get("active").toString()));
        return ResponseEntity.status(HttpStatus.CREATED).body(categoryRepo.save(c));
    }

    @PatchMapping("/categories/{id}")
    public Category updateCategory(@PathVariable String id, @RequestBody Map<String, Object> body) {
        Category c = categoryRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));
        if (body.get("name") != null && !body.get("name").toString().isBlank()) {
            c.setName(body.get("name").toString().trim());
        }
        if (body.containsKey("description")) {
            c.setDescription(body.get("description") != null ? body.get("description").toString() : "");
        }
        if (body.containsKey("active") && body.get("active") != null) {
            c.setActive(Boolean.parseBoolean(body.get("active").toString()));
        }
        return categoryRepo.save(c);
    }

    @DeleteMapping("/categories/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCategory(@PathVariable String id) {
        if (foodRepo.countByCategoryId(id) > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This category still has food items. Reassign or hide it instead.");
        }
        categoryRepo.deleteById(id);
    }

    // ---- Foods ----
    @GetMapping("/foods")
    public List<Map<String, Object>> getAllFoods() {
        Map<String, Category> catMap = categoryRepo.findAll().stream()
                .collect(Collectors.toMap(Category::getId, c -> c, (a, b) -> a));
        Map<String, Restaurant> restMap = restaurantRepo.findAll().stream()
                .collect(Collectors.toMap(Restaurant::getId, r -> r, (a, b) -> a));
        return foodRepo.findAll().stream()
                .map(f -> FoodController.enrichFood(f, catMap, restMap))
                .toList();
    }

    @PostMapping("/foods")
    public ResponseEntity<FoodItem> createFood(@RequestBody Map<String, Object> body) {
        String name = body.get("name") != null ? body.get("name").toString().trim() : "";
        if (name.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Dish name is required");

        FoodItem item = new FoodItem();
        item.setName(name);
        item.setPrice(body.get("price") != null && !body.get("price").toString().isBlank()
                ? Double.valueOf(body.get("price").toString()) : 0.0);
        item.setDescription(body.get("description") != null ? body.get("description").toString() : "");

        Object img = body.get("imageUrl") != null ? body.get("imageUrl") : body.get("image_url");
        item.setImageUrl(img != null && !img.toString().isBlank() ? img.toString().trim() : null);

        Object catId = body.get("categoryId") != null ? body.get("categoryId") : body.get("category_id");
        item.setCategoryId(catId != null && !catId.toString().isBlank() ? catId.toString().trim() : null);

        Object restId = body.get("restaurantId") != null ? body.get("restaurantId") : body.get("restaurant_id");
        item.setRestaurantId(restId != null && !restId.toString().isBlank() ? restId.toString().trim() : null);

        Object vegVal = body.get("isVeg") != null ? body.get("isVeg") : body.get("vegetarian");
        item.setVegetarian(vegVal == null || Boolean.parseBoolean(vegVal.toString()));
        item.setAvailable(body.get("available") == null || Boolean.parseBoolean(body.get("available").toString()));
        item.setDietaryTags(body.get("dietaryTags") != null ? body.get("dietaryTags").toString() : null);
        item.setAllergens(body.get("allergens") != null ? body.get("allergens").toString() : null);

        return ResponseEntity.status(HttpStatus.CREATED).body(foodRepo.save(item));
    }

    @PatchMapping("/foods/{id}")
    public FoodItem updateFood(@PathVariable String id, @RequestBody Map<String, Object> body) {
        FoodItem item = foodRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Food item not found"));

        if (body.containsKey("name") && body.get("name") != null) {
            String nextName = body.get("name").toString().trim();
            if (nextName.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Dish name cannot be empty");
            item.setName(nextName);
        }
        if (body.containsKey("price") && body.get("price") != null && !body.get("price").toString().isBlank()) {
            item.setPrice(Double.valueOf(body.get("price").toString()));
        }
        if (body.containsKey("description")) {
            item.setDescription(body.get("description") != null ? body.get("description").toString() : "");
        }
        if (body.containsKey("imageUrl") || body.containsKey("image_url")) {
            Object img = body.containsKey("imageUrl") ? body.get("imageUrl") : body.get("image_url");
            item.setImageUrl(img != null && !img.toString().isBlank() ? img.toString().trim() : null);
        }
        if (body.containsKey("categoryId") || body.containsKey("category_id")) {
            Object catId = body.containsKey("categoryId") ? body.get("categoryId") : body.get("category_id");
            item.setCategoryId(catId != null && !catId.toString().isBlank() ? catId.toString().trim() : null);
        }
        if (body.containsKey("restaurantId") || body.containsKey("restaurant_id")) {
            Object restId = body.containsKey("restaurantId") ? body.get("restaurantId") : body.get("restaurant_id");
            item.setRestaurantId(restId != null && !restId.toString().isBlank() ? restId.toString().trim() : null);
        }
        if (body.containsKey("isVeg") || body.containsKey("vegetarian")) {
            Object vegVal = body.containsKey("isVeg") ? body.get("isVeg") : body.get("vegetarian");
            if (vegVal != null) item.setVegetarian(Boolean.parseBoolean(vegVal.toString()));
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
    public void deleteFood(@PathVariable String id) {
        if (!foodRepo.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Food item not found");
        }
        foodRepo.deleteById(id);
    }

    // ---- Orders ----
    @GetMapping("/orders")
    public List<Map<String, Object>> getAllOrders() {
        return orderRepo.findAllByOrderByCreatedAtDesc().stream()
                .map(orderService::enrichOrder)
                .toList();
    }

    @PatchMapping("/orders/{id}/status")
    public Map<String, Object> updateOrderStatus(@PathVariable String id, @RequestBody Map<String, Object> body) {
        String nextStatus = body != null && body.get("status") != null ? body.get("status").toString().trim() : "";
        Order order = orderRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
        return orderService.enrichOrder(orderService.updateStatus(order, nextStatus, false));
    }

    // ---- Specials & Deals ----
    @GetMapping("/specials")
    public List<Map<String, Object>> getAllSpecials() {
        Map<String, FoodItem> foodMap = foodRepo.findAll().stream()
                .collect(Collectors.toMap(FoodItem::getId, f -> f, (a, b) -> a));
        Map<String, Restaurant> restMap = restaurantRepo.findAll().stream()
                .collect(Collectors.toMap(Restaurant::getId, r -> r, (a, b) -> a));
        return specialRepo.findAllByOrderBySpecialDateDescCreatedAtDesc().stream()
                .map(ds -> SpecialController.enrichSpecial(ds, foodMap, restMap))
                .toList();
    }

    @PostMapping("/specials")
    public ResponseEntity<DailySpecial> createSpecial(@RequestBody Map<String, Object> body) {
        String dishName = body.get("dishName") != null ? body.get("dishName").toString().trim() : "";
        if (dishName.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Dish name is required");
        DailySpecial ds = new DailySpecial();
        ds.setRestaurantId(body.get("restaurantId") != null && !body.get("restaurantId").toString().isBlank()
                ? body.get("restaurantId").toString().trim() : null);
        ds.setFoodItemId(body.get("foodItemId") != null && !body.get("foodItemId").toString().isBlank()
                ? body.get("foodItemId").toString().trim() : null);
        ds.setDishName(dishName);
        ds.setDescription(body.get("description") != null ? body.get("description").toString() : "");
        ds.setImageUrl(body.get("imageUrl") != null ? body.get("imageUrl").toString() : null);
        ds.setSpecialDate(body.get("specialDate") != null && !body.get("specialDate").toString().isBlank()
                ? LocalDate.parse(body.get("specialDate").toString()) : LocalDate.now());
        ds.setSpecialPrice(new BigDecimal(body.get("specialPrice").toString()));
        int portions = body.get("availablePortions") != null
                ? Integer.parseInt(body.get("availablePortions").toString()) : 20;
        ds.setTotalPortions(portions);
        ds.setAvailablePortions(portions);
        ds.setStartTime(body.get("startTime") != null ? body.get("startTime").toString() : "09:00");
        ds.setEndTime(body.get("endTime") != null ? body.get("endTime").toString() : "21:00");
        ds.setAvailable(true);
        return ResponseEntity.status(HttpStatus.CREATED).body(specialRepo.save(ds));
    }

    @PatchMapping("/specials/{id}")
    public DailySpecial updateSpecial(@PathVariable String id, @RequestBody Map<String, Object> body) {
        DailySpecial ds = specialRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Special not found"));
        if (body.get("availablePortions") != null) {
            ds.setAvailablePortions(Math.max(0, Integer.parseInt(body.get("availablePortions").toString())));
        }
        if (body.containsKey("available") && body.get("available") != null) {
            ds.setAvailable(Boolean.parseBoolean(body.get("available").toString()));
        }
        return specialRepo.save(ds);
    }

    @GetMapping("/deals")
    public List<Map<String, Object>> getAllDeals() {
        Map<String, Restaurant> restMap = restaurantRepo.findAll().stream()
                .collect(Collectors.toMap(Restaurant::getId, r -> r, (a, b) -> a));
        return dealRepo.findAllByOrderByCreatedAtDesc().stream()
                .map(d -> DealController.enrichDeal(d, restMap))
                .toList();
    }

    @PostMapping("/deals")
    public ResponseEntity<LastMinuteDeal> createDeal(@RequestBody Map<String, Object> body) {
        String title = body.get("title") != null ? body.get("title").toString().trim() : "";
        if (title.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Deal title is required");
        BigDecimal orig = new BigDecimal(body.get("originalPrice").toString());
        BigDecimal disc = new BigDecimal(body.get("discountedPrice").toString());
        if (disc.compareTo(orig) >= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Offer price must be less than original price");
        }
        int portions = body.get("remainingPortions") != null
                ? Math.max(1, Integer.parseInt(body.get("remainingPortions").toString())) : 5;
        int hours = body.get("hoursValid") != null
                ? Math.max(1, Integer.parseInt(body.get("hoursValid").toString())) : 3;

        LastMinuteDeal deal = new LastMinuteDeal();
        deal.setRestaurantId(body.get("restaurantId") != null && !body.get("restaurantId").toString().isBlank()
                ? body.get("restaurantId").toString().trim() : null);
        deal.setTitle(title);
        deal.setDescription(body.get("description") != null ? body.get("description").toString() : "");
        deal.setOriginalPrice(orig);
        deal.setDiscountedPrice(disc);
        deal.setTotalPortions(portions);
        deal.setRemainingPortions(portions);
        deal.setExpiresAt(LocalDateTime.now().plusHours(hours));
        deal.setActive(true);
        return ResponseEntity.status(HttpStatus.CREATED).body(dealRepo.save(deal));
    }

    @PatchMapping("/deals/{id}")
    public LastMinuteDeal updateDeal(@PathVariable String id, @RequestBody Map<String, Object> body) {
        LastMinuteDeal deal = dealRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Deal not found"));
        if (body.get("remainingPortions") != null) {
            int rem = Math.max(0, Integer.parseInt(body.get("remainingPortions").toString()));
            deal.setRemainingPortions(rem);
            deal.setActive(rem > 0);
        }
        if (body.containsKey("active") && body.get("active") != null) {
            deal.setActive(Boolean.parseBoolean(body.get("active").toString()));
        }
        return dealRepo.save(deal);
    }

    // ---- Coupons ----
    @GetMapping("/coupons")
    public List<Coupon> listCoupons() {
        return couponRepo.findAllByOrderByCreatedAtDesc();
    }

    @PostMapping("/coupons")
    public ResponseEntity<Coupon> createCoupon(@RequestBody Map<String, Object> body) {
        String code = body.get("code") != null ? body.get("code").toString().trim().toUpperCase() : "";
        if (code.length() < 3) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Coupon code must be at least 3 chars");
        if (couponRepo.findByCodeIgnoreCase(code).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Coupon code already exists");
        }
        Coupon c = new Coupon();
        c.setCode(code);
        c.setDescription(body.get("description") != null ? body.get("description").toString().trim() : "");
        c.setDiscountType(body.get("discountType") != null
                ? DiscountType.valueOf(body.get("discountType").toString().trim().toUpperCase())
                : DiscountType.PERCENTAGE);
        c.setDiscountValue(new BigDecimal(body.get("discountValue").toString()));
        c.setMinOrderAmount(body.get("minOrderAmount") != null && !body.get("minOrderAmount").toString().isBlank()
                ? new BigDecimal(body.get("minOrderAmount").toString()) : BigDecimal.ZERO);
        if (body.get("maxDiscountAmount") != null && !body.get("maxDiscountAmount").toString().isBlank()) {
            c.setMaxDiscountAmount(new BigDecimal(body.get("maxDiscountAmount").toString()));
        }
        if (body.get("usageLimit") != null && !body.get("usageLimit").toString().isBlank()) {
            c.setUsageLimit(Integer.parseInt(body.get("usageLimit").toString()));
        }
        if (body.get("perUserLimit") != null && !body.get("perUserLimit").toString().isBlank()) {
            c.setPerUserLimit(Integer.parseInt(body.get("perUserLimit").toString()));
        }
        if (body.get("validUntil") != null && !body.get("validUntil").toString().isBlank()) {
            String raw = body.get("validUntil").toString().trim();
            c.setValidUntil(raw.length() == 10 ? LocalDate.parse(raw).atTime(23, 59, 59) : LocalDateTime.parse(raw));
        }
        c.setActive(body.get("active") == null || Boolean.parseBoolean(body.get("active").toString()));
        return ResponseEntity.status(HttpStatus.CREATED).body(couponRepo.save(c));
    }

    @PatchMapping("/coupons/{id}")
    public Coupon toggleCoupon(@PathVariable String id, @RequestBody Map<String, Object> body) {
        Coupon c = couponRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Coupon not found"));
        if (body.containsKey("active") && body.get("active") != null) {
            c.setActive(Boolean.parseBoolean(body.get("active").toString()));
        }
        return couponRepo.save(c);
    }

    @DeleteMapping("/coupons/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCoupon(@PathVariable String id) {
        couponRepo.deleteById(id);
    }

    // ---- Loyalty & Game Rules ----
    @GetMapping("/loyalty-config")
    public LoyaltyConfig getLoyaltyConfig() {
        return walletService.getConfig();
    }

    @PutMapping("/loyalty-config")
    public LoyaltyConfig updateLoyaltyConfig(@RequestBody Map<String, Object> body) {
        LoyaltyConfig cfg = walletService.getConfig();
        if (body.get("pointsPerGameScoreDivisor") != null) {
            cfg.setPointsPerGameScoreDivisor(Math.max(1, Integer.parseInt(body.get("pointsPerGameScoreDivisor").toString())));
        }
        if (body.get("maxCoinsPerGameRound") != null) {
            cfg.setMaxCoinsPerGameRound(Math.max(1, Integer.parseInt(body.get("maxCoinsPerGameRound").toString())));
        }
        if (body.get("coinsPerRupee") != null) {
            cfg.setCoinsPerRupee(Math.max(1, Integer.parseInt(body.get("coinsPerRupee").toString())));
        }
        if (body.get("maxRedemptionPercent") != null) {
            int pct = Integer.parseInt(body.get("maxRedemptionPercent").toString());
            cfg.setMaxRedemptionPercent(Math.max(1, Math.min(100, pct)));
        }
        if (body.get("minOrderForRedemption") != null) {
            cfg.setMinOrderForRedemption(new BigDecimal(body.get("minOrderForRedemption").toString()).max(BigDecimal.ZERO));
        }
        if (body.get("minCoinsToRedeem") != null) {
            cfg.setMinCoinsToRedeem(Math.max(1, Integer.parseInt(body.get("minCoinsToRedeem").toString())));
        }
        if (body.containsKey("refundCoinsOnCancel") && body.get("refundCoinsOnCancel") != null) {
            cfg.setRefundCoinsOnCancel(Boolean.parseBoolean(body.get("refundCoinsOnCancel").toString()));
        }
        return loyaltyConfigRepo.save(cfg);
    }

    // ---- Wallet & Group Order Monitoring ----
    @GetMapping("/wallet-transactions")
    public List<Map<String, Object>> allWalletTransactions() {
        Map<String, String> userEmails = userRepo.findAll().stream()
                .collect(Collectors.toMap(User::getId, User::getEmail, (a, b) -> a));
        return walletTxRepo.findAllByOrderByCreatedAtDesc().stream().map(tx -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", tx.getId());
            m.put("userId", tx.getUserId());
            m.put("userEmail", userEmails.getOrDefault(tx.getUserId(), tx.getUserId()));
            m.put("amount", tx.getAmount());
            m.put("cashAmount", tx.getCashAmount());
            m.put("reason", tx.getReason());
            m.put("txType", tx.getTxType());
            m.put("currencyType", tx.getCurrencyType());
            m.put("description", tx.getDescription());
            m.put("createdAt", tx.getCreatedAt() != null ? tx.getCreatedAt().toString() : null);
            return m;
        }).toList();
    }

    @GetMapping("/group-orders")
    public List<Map<String, Object>> allGroupOrders() {
        Map<String, Restaurant> restMap = restaurantRepo.findAll().stream()
                .collect(Collectors.toMap(Restaurant::getId, r -> r, (a, b) -> a));
        return groupOrderRepo.findAllByOrderByCreatedAtDesc().stream()
                .map(g -> groupOrderController.buildGroupPayload(g, null, restMap.get(g.getRestaurantId())))
                .toList();
    }
}
