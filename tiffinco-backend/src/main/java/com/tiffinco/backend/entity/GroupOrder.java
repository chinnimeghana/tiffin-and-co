package com.tiffinco.backend.entity;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;
import jakarta.persistence.*;

@Entity
@Table(name = "group_orders")
public class GroupOrder {

    public enum GroupStatus { OPEN, CLOSED, ORDERED, CANCELLED }
    public enum PaymentMode { CREATOR_PAYS_ALL, SPLIT_INDIVIDUAL }
    public enum GroupPaymentStatus { PENDING, PARTIAL, PAID }

    @Id
    @Column(columnDefinition = "CHAR(36)", nullable = false)
    private String id;

    @Column(name = "group_code", nullable = false, unique = true, length = 20)
    private String groupCode;

    @Column(name = "created_by", columnDefinition = "CHAR(36)", nullable = false)
    private String createdBy;

    @Column(name = "restaurant_id", columnDefinition = "CHAR(36)", nullable = false)
    private String restaurantId;

    @Column(nullable = false, length = 150)
    private String title = "Group Order";

    @Column(name = "delivery_address", columnDefinition = "TEXT")
    private String deliveryAddress;

    @Enumerated(EnumType.STRING)
    @Column(name = "group_status", nullable = false)
    private GroupStatus groupStatus = GroupStatus.OPEN;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_mode", nullable = false)
    private PaymentMode paymentMode = PaymentMode.SPLIT_INDIVIDUAL;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_status", nullable = false)
    private GroupPaymentStatus paymentStatus = GroupPaymentStatus.PENDING;

    @Column(name = "max_members", nullable = false)
    private Integer maxMembers = 10;

    @Column(name = "min_order_amount", nullable = false, precision = 10, scale = 2)
    private BigDecimal minOrderAmount = BigDecimal.ZERO;

    @Column(name = "join_deadline")
    private LocalDateTime joinDeadline;

    @Column(name = "placed_order_id", columnDefinition = "CHAR(36)")
    private String placedOrderId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID().toString();
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (minOrderAmount == null) minOrderAmount = BigDecimal.ZERO;
        if (maxMembers == null) maxMembers = 10;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getGroupCode() { return groupCode; }
    public void setGroupCode(String groupCode) { this.groupCode = groupCode; }
    public String getCreatedBy() { return createdBy; }
    public void setCreatedBy(String createdBy) { this.createdBy = createdBy; }
    public String getRestaurantId() { return restaurantId; }
    public void setRestaurantId(String restaurantId) { this.restaurantId = restaurantId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDeliveryAddress() { return deliveryAddress; }
    public void setDeliveryAddress(String deliveryAddress) { this.deliveryAddress = deliveryAddress; }
    public GroupStatus getGroupStatus() { return groupStatus; }
    public void setGroupStatus(GroupStatus groupStatus) { this.groupStatus = groupStatus; }
    public PaymentMode getPaymentMode() { return paymentMode; }
    public void setPaymentMode(PaymentMode paymentMode) { this.paymentMode = paymentMode; }
    public GroupPaymentStatus getPaymentStatus() { return paymentStatus; }
    public void setPaymentStatus(GroupPaymentStatus paymentStatus) { this.paymentStatus = paymentStatus; }
    public Integer getMaxMembers() { return maxMembers; }
    public void setMaxMembers(Integer maxMembers) { this.maxMembers = maxMembers; }
    public BigDecimal getMinOrderAmount() { return minOrderAmount; }
    public void setMinOrderAmount(BigDecimal minOrderAmount) { this.minOrderAmount = minOrderAmount; }
    public LocalDateTime getJoinDeadline() { return joinDeadline; }
    public void setJoinDeadline(LocalDateTime joinDeadline) { this.joinDeadline = joinDeadline; }
    public String getPlacedOrderId() { return placedOrderId; }
    public void setPlacedOrderId(String placedOrderId) { this.placedOrderId = placedOrderId; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
