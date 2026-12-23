package com.tiffinco.backend.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import com.tiffinco.backend.entity.LoyaltyConfig;

public interface LoyaltyConfigRepository extends JpaRepository<LoyaltyConfig, String> {
}
