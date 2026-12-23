package com.tiffinco.backend.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "food_items")
public class FoodItem {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(columnDefinition = "CHAR(36)")
    private String id;

    @Column(nullable = false)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String description;

    private Double price;

    @Column(name = "image_url", columnDefinition = "TEXT")
    private String imageUrl;

    private Boolean available = true;

    @Column(name = "vegetarian", nullable = false)
    private Boolean vegetarian = true;

    @Column(name = "is_veg")
    private Boolean isVeg = true;

    @Column(name = "category_id", columnDefinition = "CHAR(36)")
    private String categoryId;

    @Column(name = "restaurant_id", columnDefinition = "CHAR(36)")
    private String restaurantId;

    @Column(name = "dietary_tags", length = 255)
    private String dietaryTags;

    @Column(length = 255)
    private String allergens;

    @Column(name = "prep_time_mins", nullable = false)
    private Integer prepTimeMins = 20;

    @PrePersist
    @PreUpdate
    protected void syncVeg() {
        if (vegetarian == null) vegetarian = isVeg != null ? isVeg : true;
        isVeg = vegetarian;
        if (available == null) available = true;
        if (prepTimeMins == null) prepTimeMins = 20;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public Double getPrice() { return price; }
    public void setPrice(Double price) { this.price = price; }
    public String getImageUrl() { return imageUrl; }
    public void setImageUrl(String imageUrl) { this.imageUrl = imageUrl; }
    public Boolean getAvailable() { return available; }
    public void setAvailable(Boolean available) { this.available = available; }
    public Boolean getVegetarian() { return vegetarian != null ? vegetarian : (isVeg != null ? isVeg : true); }
    public void setVegetarian(Boolean vegetarian) {
        this.vegetarian = vegetarian != null ? vegetarian : true;
        this.isVeg = this.vegetarian;
    }
    public Boolean getIsVeg() { return getVegetarian(); }
    public void setIsVeg(Boolean isVeg) { setVegetarian(isVeg); }
    public String getCategoryId() { return categoryId; }
    public void setCategoryId(String categoryId) { this.categoryId = categoryId; }
    public String getRestaurantId() { return restaurantId; }
    public void setRestaurantId(String restaurantId) { this.restaurantId = restaurantId; }
    public String getDietaryTags() { return dietaryTags; }
    public void setDietaryTags(String dietaryTags) { this.dietaryTags = dietaryTags; }
    public String getAllergens() { return allergens; }
    public void setAllergens(String allergens) { this.allergens = allergens; }
    public Integer getPrepTimeMins() { return prepTimeMins; }
    public void setPrepTimeMins(Integer prepTimeMins) { this.prepTimeMins = prepTimeMins; }
}
