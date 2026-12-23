package com.tiffinco.backend.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import com.tiffinco.backend.entity.FoodItem;

@Repository
public interface FoodItemRepository extends JpaRepository<FoodItem, String> {
    List<FoodItem> findByAvailableTrue();
    List<FoodItem> findByRestaurantId(String restaurantId);
    List<FoodItem> findByRestaurantIdAndAvailableTrue(String restaurantId);
    long countByCategoryId(String categoryId);
    long countByRestaurantId(String restaurantId);
}
