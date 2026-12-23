package com.tiffinco.backend.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import com.tiffinco.backend.entity.CustomerSubscription;

public interface CustomerSubscriptionRepository extends JpaRepository<CustomerSubscription, String> {
    List<CustomerSubscription> findByUserIdOrderByCreatedAtDesc(String userId);
    List<CustomerSubscription> findByRestaurantIdOrderByCreatedAtDesc(String restaurantId);
}
