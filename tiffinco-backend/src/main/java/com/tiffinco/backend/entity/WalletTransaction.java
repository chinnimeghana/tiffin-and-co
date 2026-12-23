package com.tiffinco.backend.entity;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;
import jakarta.persistence.*;

@Entity
@Table(name = "wallet_transactions")
public class WalletTransaction {

    @Id
    @Column(name = "id", columnDefinition = "CHAR(36)", nullable = false)
    private String id;

    @Column(name = "user_id", columnDefinition = "CHAR(36)", nullable = false)
    private String userId;

    @Column(nullable = false)
    private Integer amount = 0;

    @Column(nullable = false, length = 50)
    private String reason;

    @Column(name = "tx_type", nullable = false, length = 20)
    private String txType = "CREDIT";

    @Column(name = "currency_type", nullable = false, length = 20)
    private String currencyType = "COINS";

    @Column(name = "cash_amount", nullable = false, precision = 10, scale = 2)
    private BigDecimal cashAmount = BigDecimal.ZERO;

    @Column(length = 255)
    private String description;

    @Column(name = "balance_after")
    private Integer balanceAfter;

    @Column(name = "game_session_id", columnDefinition = "CHAR(36)", unique = true)
    private String gameSessionId;

    @Column(name = "order_id", columnDefinition = "CHAR(36)")
    private String orderId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID().toString();
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (cashAmount == null) cashAmount = BigDecimal.ZERO;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public Integer getAmount() { return amount; }
    public void setAmount(Integer amount) { this.amount = amount; }
    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
    public String getTxType() { return txType; }
    public void setTxType(String txType) { this.txType = txType; }
    public String getCurrencyType() { return currencyType; }
    public void setCurrencyType(String currencyType) { this.currencyType = currencyType; }
    public BigDecimal getCashAmount() { return cashAmount; }
    public void setCashAmount(BigDecimal cashAmount) { this.cashAmount = cashAmount; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public Integer getBalanceAfter() { return balanceAfter; }
    public void setBalanceAfter(Integer balanceAfter) { this.balanceAfter = balanceAfter; }
    public String getGameSessionId() { return gameSessionId; }
    public void setGameSessionId(String gameSessionId) { this.gameSessionId = gameSessionId; }
    public String getOrderId() { return orderId; }
    public void setOrderId(String orderId) { this.orderId = orderId; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
