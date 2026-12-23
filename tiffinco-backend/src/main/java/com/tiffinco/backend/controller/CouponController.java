package com.tiffinco.backend.controller;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import com.tiffinco.backend.entity.Coupon;
import com.tiffinco.backend.entity.User;
import com.tiffinco.backend.repository.CouponRepository;
import com.tiffinco.backend.service.AuthHelperService;
import com.tiffinco.backend.service.CouponService;
import com.tiffinco.backend.service.CouponService.ValidatedCoupon;

@RestController
@RequestMapping("/api/coupons")
public class CouponController {

    private final CouponRepository couponRepo;
    private final CouponService couponService;
    private final AuthHelperService authHelper;

    public CouponController(
            CouponRepository couponRepo,
            CouponService couponService,
            AuthHelperService authHelper) {
        this.couponRepo = couponRepo;
        this.couponService = couponService;
        this.authHelper = authHelper;
    }

    @GetMapping("/available")
    public List<Coupon> listAvailableCoupons() {
        LocalDateTime now = LocalDateTime.now();
        return couponRepo.findByActiveTrueOrderByCreatedAtDesc().stream()
                .filter(c -> c.getValidFrom() == null || !now.isBefore(c.getValidFrom()))
                .filter(c -> c.getValidUntil() == null || !now.isAfter(c.getValidUntil()))
                .filter(c -> c.getUsageLimit() == null || c.getUsedCount() < c.getUsageLimit())
                .toList();
    }

    @PostMapping("/validate")
    public Map<String, Object> validateCoupon(@RequestBody Map<String, Object> body, Authentication auth) {
        User user = authHelper.requireUser(auth);
        String code = body.get("code") != null ? body.get("code").toString() : "";
        BigDecimal subtotal = BigDecimal.ZERO;
        if (body.get("subtotal") != null) {
            try {
                subtotal = new BigDecimal(body.get("subtotal").toString());
            } catch (Exception ex) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid subtotal");
            }
        }
        ValidatedCoupon res = couponService.validateForUser(code, user.getId(), subtotal);
        return Map.of(
                "valid", true,
                "code", res.coupon().getCode(),
                "description", res.coupon().getDescription() != null ? res.coupon().getDescription() : "",
                "discountAmount", res.discountAmount(),
                "discountType", res.coupon().getDiscountType().name(),
                "discountValue", res.coupon().getDiscountValue()
        );
    }
}
