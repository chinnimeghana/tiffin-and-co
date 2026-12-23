package com.tiffinco.backend.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import com.tiffinco.backend.entity.Review;

public interface ReviewRepository extends JpaRepository<Review, String> {
    List<Review> findByRestaurantIdOrderByCreatedAtDesc(String restaurantId);
    List<Review> findByUserIdOrderByCreatedAtDesc(String userId);
}
