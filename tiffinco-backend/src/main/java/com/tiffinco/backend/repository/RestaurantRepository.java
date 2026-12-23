package com.tiffinco.backend.repository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import com.tiffinco.backend.entity.Restaurant;

public interface RestaurantRepository extends JpaRepository<Restaurant, String> {
    List<Restaurant> findByApprovedTrueOrderByNameAsc();
    List<Restaurant> findByApprovedTrueAndActiveTrueOrderByNameAsc();
    Optional<Restaurant> findFirstByOwnerUserIdOrderByCreatedAtDesc(String ownerUserId);
    List<Restaurant> findByOwnerUserId(String ownerUserId);
}
