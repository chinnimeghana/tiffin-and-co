package com.tiffinco.backend.repository;

import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import com.tiffinco.backend.entity.DailySpecial;

public interface DailySpecialRepository extends JpaRepository<DailySpecial, String> {
    List<DailySpecial> findBySpecialDateOrderByCreatedAtDesc(LocalDate specialDate);
    List<DailySpecial> findByRestaurantIdOrderBySpecialDateDescCreatedAtDesc(String restaurantId);
    List<DailySpecial> findAllByOrderBySpecialDateDescCreatedAtDesc();
}
