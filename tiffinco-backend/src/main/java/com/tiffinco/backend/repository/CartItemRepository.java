package com.tiffinco.backend.repository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import com.tiffinco.backend.entity.CartItem;

public interface CartItemRepository extends JpaRepository<CartItem, String> {
    List<CartItem> findByUserIdOrderByCreatedAtAsc(String userId);
    Optional<CartItem> findByUserIdAndFoodItemId(String userId, String foodItemId);
}