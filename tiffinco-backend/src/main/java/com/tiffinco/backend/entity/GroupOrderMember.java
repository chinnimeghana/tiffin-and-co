package com.tiffinco.backend.entity;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;
import jakarta.persistence.*;

@Entity
@Table(name = "group_order_members")
public class GroupOrderMember {

    public enum MemberStatus { JOINED, LEFT, CONFIRMED }
    public enum MemberPaymentStatus { PENDING, PAID }

    @Id
    @Column(columnDefinition = "CHAR(36)", nullable = false)
    private String id;

    @Column(name = "group_order_id", columnDefinition = "CHAR(36)", nullable = false)
    private String groupOrderId;

    @Column(name = "user_id", columnDefinition = "CHAR(36)", nullable = false)
    private String userId;

    @Column(name = "member_name", length = 150)
    private String memberName;

    @Enumerated(EnumType.STRING)
    @Column(name = "member_status", nullable = false)
    private MemberStatus memberStatus = MemberStatus.JOINED;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_status", nullable = false)
    private MemberPaymentStatus paymentStatus = MemberPaymentStatus.PENDING;

    @Column(name = "paid_amount", nullable = false, precision = 10, scale = 2)
    private BigDecimal paidAmount = BigDecimal.ZERO;

    @Column(name = "joined_at", nullable = false, updatable = false)
    private LocalDateTime joinedAt;

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID().toString();
        if (joinedAt == null) joinedAt = LocalDateTime.now();
        if (paidAmount == null) paidAmount = BigDecimal.ZERO;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getGroupOrderId() { return groupOrderId; }
    public void setGroupOrderId(String groupOrderId) { this.groupOrderId = groupOrderId; }
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public String getMemberName() { return memberName; }
    public void setMemberName(String memberName) { this.memberName = memberName; }
    public MemberStatus getMemberStatus() { return memberStatus; }
    public void setMemberStatus(MemberStatus memberStatus) { this.memberStatus = memberStatus; }
    public MemberPaymentStatus getPaymentStatus() { return paymentStatus; }
    public void setPaymentStatus(MemberPaymentStatus paymentStatus) { this.paymentStatus = paymentStatus; }
    public BigDecimal getPaidAmount() { return paidAmount; }
    public void setPaidAmount(BigDecimal paidAmount) { this.paidAmount = paidAmount; }
    public LocalDateTime getJoinedAt() { return joinedAt; }
}
