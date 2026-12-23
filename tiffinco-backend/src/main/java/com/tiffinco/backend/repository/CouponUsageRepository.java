package com.tiffinco.backend.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import com.tiffinco.backend.entity.CouponUsage;

public interface CouponUsageRepository extends JpaRepository<CouponUsage, String> {
    long countByCouponIdAndUserId(String couponId, String userId);
}
