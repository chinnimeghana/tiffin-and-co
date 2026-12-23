package com.tiffinco.backend.controller;

import java.math.BigDecimal;
import java.time.LocalDate;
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

import com.tiffinco.backend.entity.CustomerSubscription;
import com.tiffinco.backend.entity.CustomerSubscription.SubscriptionStatus;
import com.tiffinco.backend.entity.Restaurant;
import com.tiffinco.backend.entity.SubscriptionPlan;
import com.tiffinco.backend.entity.SubscriptionPlan.BillingCycle;
import com.tiffinco.backend.entity.User;
import com.tiffinco.backend.repository.CustomerSubscriptionRepository;
import com.tiffinco.backend.repository.RestaurantRepository;
import com.tiffinco.backend.repository.SubscriptionPlanRepository;
import com.tiffinco.backend.service.AuthHelperService;

@RestController
@RequestMapping("/api/subscriptions")
public class SubscriptionController {

    private final CustomerSubscriptionRepository subRepo;
    private final SubscriptionPlanRepository planRepo;
    private final RestaurantRepository restaurantRepo;
    private final AuthHelperService authHelper;

    public SubscriptionController(
            CustomerSubscriptionRepository subRepo,
            SubscriptionPlanRepository planRepo,
            RestaurantRepository restaurantRepo,
            AuthHelperService authHelper) {
        this.subRepo = subRepo;
        this.planRepo = planRepo;
        this.restaurantRepo = restaurantRepo;
        this.authHelper = authHelper;
    }

    @GetMapping
    public List<Map<String, Object>> mySubscriptions(Authentication auth) {
        User user = authHelper.requireUser(auth);
        Map<String, Restaurant> restMap = restaurantRepo.findAll().stream()
                .collect(Collectors.toMap(Restaurant::getId, r -> r, (a, b) -> a));
        return subRepo.findByUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .map(s -> toDto(s, restMap))
                .toList();
    }

    @PostMapping
    @Transactional
    public Map<String, Object> createSubscription(@RequestBody Map<String, Object> body, Authentication auth) {
        User user = authHelper.requireUser(auth);
        if (!user.isApproved()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your account is awaiting admin approval");
        }

        String restaurantId = body.get("restaurantId") != null ? body.get("restaurantId").toString().trim() : "";
        Restaurant rest = restaurantRepo.findById(restaurantId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Selected kitchen not found"));
        if (!rest.isApproved() || !rest.isActive()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, rest.getName() + " is currently unavailable");
        }

        String planName = body.get("planName") != null ? body.get("planName").toString().trim() : "Weekly Tiffin Pass";
        int totalMeals = body.get("totalMeals") != null ? Integer.parseInt(body.get("totalMeals").toString()) : 5;
        BigDecimal totalAmount = body.get("totalAmount") != null
                ? new BigDecimal(body.get("totalAmount").toString())
                : BigDecimal.valueOf(totalMeals * 110L);

        BillingCycle cycle = planName.toLowerCase().contains("month") ? BillingCycle.MONTHLY : BillingCycle.WEEKLY;
        SubscriptionPlan plan = planRepo.findFirstByRestaurantIdAndPlanNameIgnoreCase(restaurantId, planName)
                .orElseGet(() -> {
                    SubscriptionPlan p = new SubscriptionPlan();
                    p.setRestaurantId(restaurantId);
                    p.setPlanName(planName);
                    p.setDescription("Daily tiffin subscription from " + rest.getName());
                    p.setBillingCycle(cycle);
                    p.setPrice(totalAmount);
                    p.setMealsPerDay(1);
                    p.setActive(true);
                    return planRepo.save(p);
                });

        // Prevent duplicate active subscription to the same plan
        boolean alreadyActive = subRepo.findByUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .anyMatch(s -> s.getSubscriptionPlanId().equals(plan.getId())
                        && s.getSubscriptionStatus() == SubscriptionStatus.ACTIVE);
        if (alreadyActive) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You already have an active subscription for this plan and kitchen");
        }

        LocalDate startDate = body.get("startDate") != null
                ? LocalDate.parse(body.get("startDate").toString())
                : LocalDate.now().plusDays(1);
        LocalDate endDate = body.get("endDate") != null
                ? LocalDate.parse(body.get("endDate").toString())
                : startDate.plusDays(Math.max(5, (long) Math.ceil(totalMeals * 1.5)));

        CustomerSubscription sub = new CustomerSubscription();
        sub.setUserId(user.getId());
        sub.setSubscriptionPlanId(plan.getId());
        sub.setRestaurantId(restaurantId);
        sub.setPlanName(planName);
        sub.setTotalMeals(totalMeals);
        sub.setRemainingMeals(totalMeals);
        sub.setMealPreference(body.get("mealPreference") != null ? body.get("mealPreference").toString() : "Veg");
        sub.setFulfillmentType(body.get("fulfillmentType") != null ? body.get("fulfillmentType").toString() : "DELIVERY");
        sub.setDeliverySlot(body.get("deliverySlot") != null ? body.get("deliverySlot").toString() : "LUNCH");
        sub.setDeliveryAddress(body.get("deliveryAddress") != null ? body.get("deliveryAddress").toString() : null);
        sub.setTotalAmount(totalAmount);
        sub.setStartDate(startDate);
        sub.setEndDate(endDate);
        sub.setSubscriptionStatus(SubscriptionStatus.ACTIVE);
        sub = subRepo.save(sub);

        return toDto(sub, Map.of(rest.getId(), rest));
    }

    @PatchMapping("/{id}/status")
    @Transactional
    public Map<String, Object> updateStatus(
            @PathVariable String id,
            @RequestBody Map<String, Object> body,
            Authentication auth) {
        User user = authHelper.requireUser(auth);
        CustomerSubscription sub = subRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Subscription not found"));
        if (!sub.getUserId().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not your subscription");
        }

        SubscriptionStatus nextStatus;
        try {
            nextStatus = SubscriptionStatus.valueOf(body.get("status").toString().trim().toUpperCase());
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid subscription status");
        }

        sub.setSubscriptionStatus(nextStatus);
        if (nextStatus == SubscriptionStatus.PAUSED) {
            sub.setPausedAt(LocalDateTime.now());
        } else if (nextStatus == SubscriptionStatus.ACTIVE) {
            sub.setResumeDate(LocalDate.now());
        }
        sub = subRepo.save(sub);

        Map<String, Restaurant> restMap = restaurantRepo.findAll().stream()
                .collect(Collectors.toMap(Restaurant::getId, r -> r, (a, b) -> a));
        return toDto(sub, restMap);
    }

    private Map<String, Object> toDto(CustomerSubscription s, Map<String, Restaurant> restMap) {
        Restaurant r = s.getRestaurantId() != null ? restMap.get(s.getRestaurantId()) : null;
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", s.getId());
        m.put("userId", s.getUserId());
        m.put("restaurantId", s.getRestaurantId());
        m.put("restaurantName", r != null ? r.getName() : "Local Kitchen");
        m.put("planName", s.getPlanName());
        m.put("totalMeals", s.getTotalMeals());
        m.put("remainingMeals", s.getRemainingMeals());
        m.put("mealPreference", s.getMealPreference());
        m.put("fulfillmentType", s.getFulfillmentType());
        m.put("deliverySlot", s.getDeliverySlot());
        m.put("deliveryAddress", s.getDeliveryAddress());
        m.put("totalAmount", s.getTotalAmount());
        m.put("startDate", s.getStartDate().toString());
        m.put("endDate", s.getEndDate().toString());
        m.put("status", s.getSubscriptionStatus().name());
        return m;
    }
}
