package com.tiffinco.backend.entity;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;
import jakarta.persistence.*;

@Entity
@Table(name = "orders")
public class Order {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @Column(name = "user_id", length = 36, nullable = false)
    private String userId;

    @Column(name = "restaurant_id", length = 36)
    private String restaurantId;

    @Column(name = "order_number", nullable = false, unique = true, length = 50)
    private String orderNumber;

    @Column(name = "payment_status", nullable = false, length = 30)
    private String paymentStatus = "PENDING";

    @Column(name = "payment_method", nullable = false, length = 30)
    private String paymentMethod = "COD";

    @Column(name = "order_status", nullable = false, length = 30)
    private String orderStatus = "PLACED";

    @Column(name = "subtotal_amount", precision = 10, scale = 2)
    private BigDecimal subtotalAmount;

    @Column(name = "total_amount", nullable = false)
    private Double totalAmount;

    @Column(name = "coins_redeemed", nullable = false)
    private Integer coinsRedeemed = 0;

    @Column(name = "coin_discount", nullable = false, precision = 10, scale = 2)
    private BigDecimal coinDiscount = BigDecimal.ZERO;

    @Column(name = "coupon_code", length = 50)
    private String couponCode;

    @Column(name = "coupon_discount", nullable = false, precision = 10, scale = 2)
    private BigDecimal couponDiscount = BigDecimal.ZERO;

    @Column(name = "delivery_address", columnDefinition = "TEXT")
    private String deliveryAddress;

    @Column(name = "phone", length = 20)
    private String phone;

    @Column(name = "fulfillment_type", nullable = false, length = 20)
    private String fulfillmentType = "DELIVERY";

    @Column(name = "pickup_slot", length = 100)
    private String pickupSlot;

    @Column(name = "group_order_id", length = 36)
    private String groupOrderId;

    @Column(name = "container_type", nullable = false, length = 30)
    private String containerType = "STANDARD";

    @Column(name = "container_returned", nullable = false)
    private boolean containerReturned = false;

    @Column(name = "delivery_person_name", length = 100)
    private String deliveryPersonName;

    @Column(name = "delivery_person_phone", length = 20)
    private String deliveryPersonPhone;

    @Column(name = "delivery_notes", columnDefinition = "TEXT")
    private String deliveryNotes;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID().toString();
        if (orderNumber == null) orderNumber = "ORD-" + System.currentTimeMillis() + "-" + id.substring(0, 4).toUpperCase();
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (coinsRedeemed == null) coinsRedeemed = 0;
        if (coinDiscount == null) coinDiscount = BigDecimal.ZERO;
        if (couponDiscount == null) couponDiscount = BigDecimal.ZERO;
        if (paymentMethod == null) paymentMethod = "COD";
        if (fulfillmentType == null) fulfillmentType = "DELIVERY";
        if (containerType == null) containerType = "STANDARD";
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public String getRestaurantId() { return restaurantId; }
    public void setRestaurantId(String restaurantId) { this.restaurantId = restaurantId; }
    public String getOrderNumber() { return orderNumber; }
    public void setOrderNumber(String orderNumber) { this.orderNumber = orderNumber; }
    public String getPaymentStatus() { return paymentStatus; }
    public void setPaymentStatus(String paymentStatus) { this.paymentStatus = paymentStatus; }
    public String getPaymentMethod() { return paymentMethod; }
    public void setPaymentMethod(String paymentMethod) { this.paymentMethod = paymentMethod; }
    public String getOrderStatus() { return orderStatus; }
    public void setOrderStatus(String orderStatus) { this.orderStatus = orderStatus; }
    public BigDecimal getSubtotalAmount() { return subtotalAmount; }
    public void setSubtotalAmount(BigDecimal subtotalAmount) { this.subtotalAmount = subtotalAmount; }
    public Double getTotalAmount() { return totalAmount; }
    public void setTotalAmount(Double totalAmount) { this.totalAmount = totalAmount; }
    public Integer getCoinsRedeemed() { return coinsRedeemed; }
    public void setCoinsRedeemed(Integer coinsRedeemed) { this.coinsRedeemed = coinsRedeemed; }
    public BigDecimal getCoinDiscount() { return coinDiscount; }
    public void setCoinDiscount(BigDecimal coinDiscount) { this.coinDiscount = coinDiscount; }
    public String getCouponCode() { return couponCode; }
    public void setCouponCode(String couponCode) { this.couponCode = couponCode; }
    public BigDecimal getCouponDiscount() { return couponDiscount; }
    public void setCouponDiscount(BigDecimal couponDiscount) { this.couponDiscount = couponDiscount; }
    public String getDeliveryAddress() { return deliveryAddress; }
    public void setDeliveryAddress(String deliveryAddress) { this.deliveryAddress = deliveryAddress; }
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
    public String getFulfillmentType() { return fulfillmentType; }
    public void setFulfillmentType(String fulfillmentType) { this.fulfillmentType = fulfillmentType; }
    public String getPickupSlot() { return pickupSlot; }
    public void setPickupSlot(String pickupSlot) { this.pickupSlot = pickupSlot; }
    public String getGroupOrderId() { return groupOrderId; }
    public void setGroupOrderId(String groupOrderId) { this.groupOrderId = groupOrderId; }
    public String getContainerType() { return containerType; }
    public void setContainerType(String containerType) { this.containerType = containerType; }
    public boolean isContainerReturned() { return containerReturned; }
    public void setContainerReturned(boolean containerReturned) { this.containerReturned = containerReturned; }
    public String getDeliveryPersonName() { return deliveryPersonName; }
    public void setDeliveryPersonName(String deliveryPersonName) { this.deliveryPersonName = deliveryPersonName; }
    public String getDeliveryPersonPhone() { return deliveryPersonPhone; }
    public void setDeliveryPersonPhone(String deliveryPersonPhone) { this.deliveryPersonPhone = deliveryPersonPhone; }
    public String getDeliveryNotes() { return deliveryNotes; }
    public void setDeliveryNotes(String deliveryNotes) { this.deliveryNotes = deliveryNotes; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
