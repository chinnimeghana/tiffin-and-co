package com.tiffinco.backend.entity;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;
import jakarta.persistence.*;

@Entity
@Table(name = "daily_specials")
public class DailySpecial {

    @Id
    @Column(name = "id", columnDefinition = "CHAR(36)", nullable = false)
    private String id;

    @Column(name = "food_item_id", columnDefinition = "CHAR(36)")
    private String foodItemId;

    @Column(name = "restaurant_id", columnDefinition = "CHAR(36)")
    private String restaurantId;

    @Column(name = "dish_name", length = 255)
    private String dishName;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "image_url", columnDefinition = "TEXT")
    private String imageUrl;

    @Column(name = "special_date", nullable = false)
    private LocalDate specialDate;

    @Column(name = "special_price", nullable = false, precision = 10, scale = 2)
    private BigDecimal specialPrice;

    @Column(name = "total_portions", nullable = false)
    private Integer totalPortions = 20;

    @Column(name = "available_portions", nullable = false)
    private Integer availablePortions = 0;

    @Column(name = "preorder_enabled", nullable = false)
    private boolean preorderEnabled = false;

    @Column(nullable = false)
    private boolean available = true;

    @Column(name = "start_time", length = 20)
    private String startTime;

    @Column(name = "end_time", length = 20)
    private String endTime;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID().toString();
        if (specialDate == null) specialDate = LocalDate.now();
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (totalPortions == null) totalPortions = availablePortions != null ? availablePortions : 20;
        if (availablePortions == null) availablePortions = totalPortions;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getFoodItemId() { return foodItemId; }
    public void setFoodItemId(String foodItemId) { this.foodItemId = foodItemId; }
    public String getRestaurantId() { return restaurantId; }
    public void setRestaurantId(String restaurantId) { this.restaurantId = restaurantId; }
    public String getDishName() { return dishName; }
    public void setDishName(String dishName) { this.dishName = dishName; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getImageUrl() { return imageUrl; }
    public void setImageUrl(String imageUrl) { this.imageUrl = imageUrl; }
    public LocalDate getSpecialDate() { return specialDate; }
    public void setSpecialDate(LocalDate specialDate) { this.specialDate = specialDate; }
    public BigDecimal getSpecialPrice() { return specialPrice; }
    public void setSpecialPrice(BigDecimal specialPrice) { this.specialPrice = specialPrice; }
    public Integer getTotalPortions() { return totalPortions; }
    public void setTotalPortions(Integer totalPortions) { this.totalPortions = totalPortions; }
    public Integer getAvailablePortions() { return availablePortions; }
    public void setAvailablePortions(Integer availablePortions) { this.availablePortions = availablePortions; }
    public boolean isPreorderEnabled() { return preorderEnabled; }
    public void setPreorderEnabled(boolean preorderEnabled) { this.preorderEnabled = preorderEnabled; }
    public boolean isAvailable() { return available; }
    public void setAvailable(boolean available) { this.available = available; }
    public String getStartTime() { return startTime; }
    public void setStartTime(String startTime) { this.startTime = startTime; }
    public String getEndTime() { return endTime; }
    public void setEndTime(String endTime) { this.endTime = endTime; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
