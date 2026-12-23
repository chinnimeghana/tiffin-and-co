package com.tiffinco.backend.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.tiffinco.backend.entity.CartItem;
import com.tiffinco.backend.entity.FoodItem;
import com.tiffinco.backend.entity.LoyaltyConfig;
import com.tiffinco.backend.entity.Order;
import com.tiffinco.backend.entity.OrderItem;
import com.tiffinco.backend.entity.OrderStatusHistory;
import com.tiffinco.backend.entity.PlayerWallet;
import com.tiffinco.backend.entity.Restaurant;
import com.tiffinco.backend.entity.User;
import com.tiffinco.backend.repository.CartItemRepository;
import com.tiffinco.backend.repository.OrderItemRepository;
import com.tiffinco.backend.repository.OrderRepository;
import com.tiffinco.backend.repository.OrderStatusHistoryRepository;
import com.tiffinco.backend.repository.RestaurantRepository;
import com.tiffinco.backend.service.CouponService.ValidatedCoupon;

@Service
public class OrderService {

    private static final Map<String, Set<String>> ALLOWED_TRANSITIONS = Map.of(
            "PLACED", Set.of("CONFIRMED", "CANCELLED"),
            "CONFIRMED", Set.of("PREPARING", "CANCELLED"),
            "PREPARING", Set.of("OUT_FOR_DELIVERY"),
            "OUT_FOR_DELIVERY", Set.of("DELIVERED"),
            "DELIVERED", Set.of(),
            "CANCELLED", Set.of()
    );

    private final OrderRepository orderRepo;
    private final OrderItemRepository orderItemRepo;
    private final OrderStatusHistoryRepository historyRepo;
    private final CartItemRepository cartRepo;
    private final RestaurantRepository restaurantRepo;
    private final WalletService walletService;
    private final CouponService couponService;

    public OrderService(
            OrderRepository orderRepo,
            OrderItemRepository orderItemRepo,
            OrderStatusHistoryRepository historyRepo,
            CartItemRepository cartRepo,
            RestaurantRepository restaurantRepo,
            WalletService walletService,
            CouponService couponService) {
        this.orderRepo = orderRepo;
        this.orderItemRepo = orderItemRepo;
        this.historyRepo = historyRepo;
        this.cartRepo = cartRepo;
        this.restaurantRepo = restaurantRepo;
        this.walletService = walletService;
        this.couponService = couponService;
    }

    @Transactional
    public Order placeCartOrder(User user, Map<String, Object> body) {
        if (!user.isApproved()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your account is awaiting admin approval");
        }

        List<CartItem> cartItems = cartRepo.findByUserIdOrderByCreatedAtAsc(user.getId());
        if (cartItems.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Your cart is empty");
        }

        String fulfillmentType = body.get("fulfillmentType") != null
                ? body.get("fulfillmentType").toString().trim().toUpperCase()
                : "DELIVERY";
        if (!"PICKUP".equals(fulfillmentType) && !"DELIVERY".equals(fulfillmentType)) {
            fulfillmentType = "DELIVERY";
        }

        String address = body.get("address") != null ? body.get("address").toString().trim() : "";
        String phone = body.get("phone") != null ? body.get("phone").toString().trim() : "";
        if ("DELIVERY".equals(fulfillmentType) && address.length() < 10) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Delivery address must be at least 10 characters");
        }
        if (phone.isEmpty() && user.getPhone() != null) {
            phone = user.getPhone();
        }
        if ("PICKUP".equals(fulfillmentType) && address.isEmpty()) {
            address = "Self Pickup";
        }

        String restaurantId = null;
        BigDecimal subtotal = BigDecimal.ZERO;
        for (CartItem ci : cartItems) {
            FoodItem food = ci.getFoodItem();
            if (food == null || !Boolean.TRUE.equals(food.getAvailable())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Some items in your cart are no longer available");
            }
            if (food.getRestaurantId() != null) {
                if (restaurantId == null) {
                    restaurantId = food.getRestaurantId();
                } else if (!Objects.equals(restaurantId, food.getRestaurantId())) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Your cart can only contain items from one restaurant");
                }
            }
            BigDecimal unit = BigDecimal.valueOf(food.getPrice() != null ? food.getPrice() : 0.0);
            subtotal = subtotal.add(unit.multiply(BigDecimal.valueOf(ci.getQuantity())));
        }

        if (restaurantId != null) {
            Restaurant rest = restaurantRepo.findById(restaurantId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Restaurant not found"));
            if (!rest.isApproved() || !rest.isActive()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, rest.getName() + " is currently closed");
            }
        }

        subtotal = subtotal.setScale(2, RoundingMode.HALF_UP);
        BigDecimal runningTotal = subtotal;

        // Apply optional coupon
        String couponCode = body.get("couponCode") != null ? body.get("couponCode").toString().trim() : "";
        ValidatedCoupon validatedCoupon = null;
        BigDecimal couponDiscount = BigDecimal.ZERO;
        if (!couponCode.isEmpty()) {
            validatedCoupon = couponService.validateForUser(couponCode, user.getId(), subtotal);
            couponDiscount = validatedCoupon.discountAmount();
            runningTotal = runningTotal.subtract(couponDiscount).max(BigDecimal.ZERO);
        }

        // Apply optional loyalty coins using LoyaltyConfig
        int requestedCoins = 0;
        Object rawCoins = body.get("coinsToUse") != null ? body.get("coinsToUse") : body.get("redeemCoins");
        if (rawCoins != null && !rawCoins.toString().isBlank()) {
            try {
                requestedCoins = Integer.parseInt(rawCoins.toString().trim());
            } catch (NumberFormatException ex) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid coins value");
            }
        }
        if (requestedCoins < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Coins cannot be negative");
        }

        int coinsRedeemed = 0;
        BigDecimal coinDiscount = BigDecimal.ZERO;
        if (requestedCoins > 0) {
            LoyaltyConfig cfg = walletService.getConfig();
            if (subtotal.compareTo(cfg.getMinOrderForRedemption()) < 0) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Minimum order of ₹" + cfg.getMinOrderForRedemption().setScale(0, RoundingMode.HALF_UP)
                                + " required to redeem Tiffin Coins");
            }
            PlayerWallet wallet = walletService.getOrCreateWalletForUpdate(user);
            if (requestedCoins > wallet.getBalance()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Insufficient Tiffin Coins balance");
            }
            if (requestedCoins < cfg.getMinCoinsToRedeem()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Minimum " + cfg.getMinCoinsToRedeem() + " coins required to redeem");
            }

            int coinsPerRupee = Math.max(1, cfg.getCoinsPerRupee());
            BigDecimal maxDiscountRupees = runningTotal
                    .multiply(BigDecimal.valueOf(cfg.getMaxRedemptionPercent()))
                    .divide(BigDecimal.valueOf(100), 0, RoundingMode.FLOOR);
            int maxCoinsByLimit = maxDiscountRupees.intValue() * coinsPerRupee;
            int usableCoins = Math.min(requestedCoins, maxCoinsByLimit);
            coinsRedeemed = (usableCoins / coinsPerRupee) * coinsPerRupee;
            coinDiscount = BigDecimal.valueOf(coinsRedeemed)
                    .divide(BigDecimal.valueOf(coinsPerRupee), 2, RoundingMode.HALF_UP);
            runningTotal = runningTotal.subtract(coinDiscount).max(BigDecimal.ZERO);
        }

        String paymentMethod = body.get("paymentMethod") != null
                ? body.get("paymentMethod").toString().trim().toUpperCase()
                : "COD";
        if (!Set.of("COD", "UPI", "CARD", "WALLET", "MOCK").contains(paymentMethod)) {
            paymentMethod = "COD";
        }

        Order order = new Order();
        order.setUserId(user.getId());
        order.setRestaurantId(restaurantId);
        order.setSubtotalAmount(subtotal);
        order.setTotalAmount(runningTotal.doubleValue());
        order.setCoinsRedeemed(coinsRedeemed);
        order.setCoinDiscount(coinDiscount);
        order.setCouponCode(validatedCoupon != null ? validatedCoupon.coupon().getCode() : null);
        order.setCouponDiscount(couponDiscount);
        order.setDeliveryAddress(address);
        order.setPhone(phone);
        order.setFulfillmentType(fulfillmentType);
        order.setPickupSlot(body.get("pickupSlot") != null ? body.get("pickupSlot").toString().trim() : null);
        order.setContainerType(body.get("containerType") != null
                && "REUSABLE_TIFFIN".equalsIgnoreCase(body.get("containerType").toString().trim())
                ? "REUSABLE_TIFFIN" : "STANDARD");
        order.setPaymentMethod(paymentMethod);
        order.setPaymentStatus("WALLET".equals(paymentMethod) ? "PAID" : "PENDING");
        order.setOrderStatus("WALLET".equals(paymentMethod) ? "CONFIRMED" : "PLACED");
        order = orderRepo.save(order);

        if (validatedCoupon != null) {
            couponService.recordUsage(validatedCoupon.coupon(), user.getId(), order.getId(), couponDiscount);
        }
        if (coinsRedeemed > 0) {
            walletService.debitCoinsForOrder(user, coinsRedeemed, order.getId(), order.getOrderNumber());
        }
        if ("WALLET".equals(paymentMethod) && runningTotal.compareTo(BigDecimal.ZERO) > 0) {
            walletService.debitCashForOrder(user, runningTotal, order.getId(), order.getOrderNumber());
        }

        for (CartItem ci : cartItems) {
            FoodItem food = ci.getFoodItem();
            double price = food.getPrice() != null ? food.getPrice() : 0.0;
            OrderItem oi = new OrderItem();
            oi.setOrderId(order.getId());
            oi.setFoodItemId(food.getId());
            oi.setFoodNameSnapshot(food.getName());
            oi.setUnitPriceSnapshot(price);
            oi.setQuantity(ci.getQuantity());
            oi.setLineTotal(price * ci.getQuantity());
            orderItemRepo.save(oi);
        }

        OrderStatusHistory placedHistory = new OrderStatusHistory();
        placedHistory.setOrderId(order.getId());
        placedHistory.setStatus("PLACED");
        historyRepo.save(placedHistory);

        if ("CONFIRMED".equals(order.getOrderStatus())) {
            OrderStatusHistory confirmedHistory = new OrderStatusHistory();
            confirmedHistory.setOrderId(order.getId());
            confirmedHistory.setStatus("CONFIRMED");
            historyRepo.save(confirmedHistory);
        }

        cartRepo.deleteAll(cartItems);
        return order;
    }

    @Transactional
    public Order updateStatus(Order order, String nextStatusRaw, boolean strictTransition) {
        String nextStatus = nextStatusRaw != null ? nextStatusRaw.trim().toUpperCase() : "";
        if (nextStatus.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Order status is required");
        }
        String current = order.getOrderStatus();
        if (current.equals(nextStatus)) {
            return order;
        }
        if (strictTransition) {
            Set<String> allowed = ALLOWED_TRANSITIONS.getOrDefault(current, Set.of());
            if (!allowed.contains(nextStatus)) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Cannot change order status from " + current + " to " + nextStatus);
            }
        }
        order.setOrderStatus(nextStatus);
        Order saved = orderRepo.save(order);

        OrderStatusHistory history = new OrderStatusHistory();
        history.setOrderId(saved.getId());
        history.setStatus(nextStatus);
        historyRepo.save(history);

        if ("CANCELLED".equals(nextStatus)) {
            if (saved.getCoinsRedeemed() != null && saved.getCoinsRedeemed() > 0) {
                walletService.refundCoinsForOrder(saved.getUserId(), saved.getCoinsRedeemed(), saved.getId(), saved.getOrderNumber());
            }
            if ("PAID".equals(saved.getPaymentStatus()) && saved.getTotalAmount() != null && saved.getTotalAmount() > 0) {
                walletService.refundCashForOrder(
                        saved.getUserId(),
                        BigDecimal.valueOf(saved.getTotalAmount()),
                        saved.getId(),
                        saved.getOrderNumber());
                saved.setPaymentStatus("REFUNDED");
                saved = orderRepo.save(saved);
            }
        }
        return saved;
    }

    public Map<String, Object> enrichOrder(Order o) {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("id", o.getId());
        row.put("userId", o.getUserId());
        row.put("restaurantId", o.getRestaurantId());
        if (o.getRestaurantId() != null) {
            restaurantRepo.findById(o.getRestaurantId()).ifPresent(r -> row.put("restaurantName", r.getName()));
        }
        row.put("orderNumber", o.getOrderNumber());
        row.put("orderStatus", o.getOrderStatus());
        row.put("paymentStatus", o.getPaymentStatus());
        row.put("paymentMethod", o.getPaymentMethod());
        row.put("subtotalAmount", o.getSubtotalAmount() != null ? o.getSubtotalAmount() : o.getTotalAmount());
        row.put("totalAmount", o.getTotalAmount());
        row.put("coinsRedeemed", o.getCoinsRedeemed());
        row.put("coinDiscount", o.getCoinDiscount());
        row.put("couponCode", o.getCouponCode());
        row.put("couponDiscount", o.getCouponDiscount());
        row.put("deliveryAddress", o.getDeliveryAddress());
        row.put("phone", o.getPhone());
        row.put("fulfillmentType", o.getFulfillmentType());
        row.put("pickupSlot", o.getPickupSlot());
        row.put("containerType", o.getContainerType());
        row.put("containerReturned", o.isContainerReturned());
        row.put("deliveryPersonName", o.getDeliveryPersonName());
        row.put("deliveryPersonPhone", o.getDeliveryPersonPhone());
        row.put("groupOrderId", o.getGroupOrderId());
        row.put("createdAt", o.getCreatedAt() != null ? o.getCreatedAt().toString() : null);
        return row;
    }
}
