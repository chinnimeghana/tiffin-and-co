package com.tiffinco.backend.entity;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import jakarta.persistence.*;

@Entity
@Table(name = "player_wallets")
public class PlayerWallet {

    @Id
    @Column(name = "user_id", columnDefinition = "CHAR(36)", nullable = false)
    private String userId;

    @Column(nullable = false)
    private Integer balance = 0;

    @Column(name = "cash_balance", nullable = false, precision = 10, scale = 2)
    private BigDecimal cashBalance = BigDecimal.ZERO;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    @PreUpdate
    protected void touch() {
        if (balance == null) balance = 0;
        if (cashBalance == null) cashBalance = BigDecimal.ZERO;
        updatedAt = LocalDateTime.now();
    }

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public Integer getBalance() { return balance != null ? balance : 0; }
    public void setBalance(Integer balance) { this.balance = balance != null ? Math.max(0, balance) : 0; }
    public BigDecimal getCashBalance() { return cashBalance != null ? cashBalance : BigDecimal.ZERO; }
    public void setCashBalance(BigDecimal cashBalance) { this.cashBalance = cashBalance != null ? cashBalance.max(BigDecimal.ZERO) : BigDecimal.ZERO; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
}
