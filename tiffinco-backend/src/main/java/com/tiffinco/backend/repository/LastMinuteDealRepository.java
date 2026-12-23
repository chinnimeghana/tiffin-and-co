package com.tiffinco.backend.repository;

import java.time.LocalDateTime;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import com.tiffinco.backend.entity.LastMinuteDeal;

public interface LastMinuteDealRepository extends JpaRepository<LastMinuteDeal, String> {
    List<LastMinuteDeal> findByActiveTrueAndRemainingPortionsGreaterThanAndExpiresAtAfterOrderByExpiresAtAsc(
            int minPortions, LocalDateTime now);
    List<LastMinuteDeal> findByRestaurantIdOrderByCreatedAtDesc(String restaurantId);
    List<LastMinuteDeal> findAllByOrderByCreatedAtDesc();
}
