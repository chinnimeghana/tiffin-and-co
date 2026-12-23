package com.tiffinco.backend.entity;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import jakarta.persistence.*;

@Entity
@Table(name = "loyalty_config")
public class LoyaltyConfig {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id = "default";

    @Column(name = "points_per_game_score_divisor", nullable = false)
    private Integer pointsPerGameScoreDivisor = 10;

    @Column(name = "max_coins_per_game_round", nullable = false)
    private Integer maxCoinsPerGameRound = 100;

    @Column(name = "coins_per_rupee", nullable = false)
    private Integer coinsPerRupee = 10;

    @Column(name = "max_redemption_percent", nullable = false)
    private Integer maxRedemptionPercent = 50;

    @Column(name = "min_order_for_redemption", nullable = false, precision = 10, scale = 2)
    private BigDecimal minOrderForRedemption = BigDecimal.valueOf(99);

    @Column(name = "min_coins_to_redeem", nullable = false)
    private Integer minCoinsToRedeem = 10;

    @Column(name = "refund_coins_on_cancel", nullable = false)
    private boolean refundCoinsOnCancel = true;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    @PreUpdate
    protected void touch() {
        updatedAt = LocalDateTime.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public Integer getPointsPerGameScoreDivisor() { return pointsPerGameScoreDivisor; }
    public void setPointsPerGameScoreDivisor(Integer pointsPerGameScoreDivisor) { this.pointsPerGameScoreDivisor = pointsPerGameScoreDivisor; }
    public Integer getMaxCoinsPerGameRound() { return maxCoinsPerGameRound; }
    public void setMaxCoinsPerGameRound(Integer maxCoinsPerGameRound) { this.maxCoinsPerGameRound = maxCoinsPerGameRound; }
    public Integer getCoinsPerRupee() { return coinsPerRupee; }
    public void setCoinsPerRupee(Integer coinsPerRupee) { this.coinsPerRupee = coinsPerRupee; }
    public Integer getMaxRedemptionPercent() { return maxRedemptionPercent; }
    public void setMaxRedemptionPercent(Integer maxRedemptionPercent) { this.maxRedemptionPercent = maxRedemptionPercent; }
    public BigDecimal getMinOrderForRedemption() { return minOrderForRedemption; }
    public void setMinOrderForRedemption(BigDecimal minOrderForRedemption) { this.minOrderForRedemption = minOrderForRedemption; }
    public Integer getMinCoinsToRedeem() { return minCoinsToRedeem; }
    public void setMinCoinsToRedeem(Integer minCoinsToRedeem) { this.minCoinsToRedeem = minCoinsToRedeem; }
    public boolean isRefundCoinsOnCancel() { return refundCoinsOnCancel; }
    public void setRefundCoinsOnCancel(boolean refundCoinsOnCancel) { this.refundCoinsOnCancel = refundCoinsOnCancel; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
}
