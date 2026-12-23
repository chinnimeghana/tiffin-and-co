package com.tiffinco.backend.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.Locale;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.tiffinco.backend.entity.Coupon;
import com.tiffinco.backend.entity.Coupon.DiscountType;
import com.tiffinco.backend.entity.CouponUsage;
import com.tiffinco.backend.repository.CouponRepository;
import com.tiffinco.backend.repository.CouponUsageRepository;

@Service
public class CouponService {

    private final CouponRepository couponRepo;
    private final CouponUsageRepository usageRepo;

    public CouponService(CouponRepository couponRepo, CouponUsageRepository usageRepo) {
        this.couponRepo = couponRepo;
        this.usageRepo = usageRepo;
    }

    public record ValidatedCoupon(Coupon coupon, BigDecimal discountAmount) {}

    public ValidatedCoupon validateForUser(String rawCode, String userId, BigDecimal orderSubtotal) {
        if (rawCode == null || rawCode.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Coupon code is required");
        }
        String code = rawCode.trim().toUpperCase(Locale.ROOT);
        Coupon coupon = couponRepo.findByCodeIgnoreCase(code)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Invalid coupon code"));

        if (!coupon.isActive()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This coupon is no longer active");
        }

        LocalDateTime now = LocalDateTime.now();
        if (coupon.getValidFrom() != null && now.isBefore(coupon.getValidFrom())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This coupon is not active yet");
        }
        if (coupon.getValidUntil() != null && now.isAfter(coupon.getValidUntil())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This coupon has expired");
        }
        if (coupon.getUsageLimit() != null && coupon.getUsedCount() >= coupon.getUsageLimit()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Coupon usage limit has been reached");
        }

        long userUses = usageRepo.countByCouponIdAndUserId(coupon.getId(), userId);
        if (coupon.getPerUserLimit() != null && userUses >= coupon.getPerUserLimit()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You have already used this coupon");
        }

        if (orderSubtotal.compareTo(coupon.getMinOrderAmount()) < 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Minimum order of ₹" + coupon.getMinOrderAmount().setScale(0, RoundingMode.HALF_UP) + " required for this coupon");
        }

        BigDecimal discount;
        if (coupon.getDiscountType() == DiscountType.PERCENTAGE) {
            discount = orderSubtotal
                    .multiply(coupon.getDiscountValue())
                    .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
            if (coupon.getMaxDiscountAmount() != null && coupon.getMaxDiscountAmount().compareTo(BigDecimal.ZERO) > 0) {
                discount = discount.min(coupon.getMaxDiscountAmount());
            }
        } else {
            discount = coupon.getDiscountValue();
        }
        discount = discount.min(orderSubtotal).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

        return new ValidatedCoupon(coupon, discount);
    }

    @Transactional
    public void recordUsage(Coupon coupon, String userId, String orderId, BigDecimal discountApplied) {
        coupon.setUsedCount(coupon.getUsedCount() + 1);
        couponRepo.save(coupon);

        CouponUsage usage = new CouponUsage();
        usage.setCouponId(coupon.getId());
        usage.setUserId(userId);
        usage.setOrderId(orderId);
        usage.setDiscountApplied(discountApplied);
        usageRepo.save(usage);
    }
}
