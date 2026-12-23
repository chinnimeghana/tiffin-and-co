package com.tiffinco.backend.repository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import com.tiffinco.backend.entity.SubscriptionPlan;

public interface SubscriptionPlanRepository extends JpaRepository<SubscriptionPlan, String> {
    List<SubscriptionPlan> findByRestaurantIdAndActiveTrue(String restaurantId);
    Optional<SubscriptionPlan> findFirstByRestaurantIdAndPlanNameIgnoreCase(String restaurantId, String planName);
}
