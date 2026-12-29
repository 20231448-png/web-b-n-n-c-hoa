package com.perfumeshop.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "products")
@Data
@NoArgsConstructor
public class Product {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "brand_id", nullable = false)
    private Brand brand;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id", nullable = false)
    private Category category;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(nullable = false, unique = true, length = 220)
    private String slug;

    @Column(nullable = false, unique = true, length = 80)
    private String sku;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Enumerated(EnumType.STRING)
    private Concentration concentration = Concentration.EDP;

    @Enumerated(EnumType.STRING)
    @Column(name = "target_group", nullable = false)
    private TargetGroup targetGroup = TargetGroup.UNISEX;

    @Column(name = "volume_ml", precision = 7, scale = 2)
    private BigDecimal volumeMl;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal price;

    @Column(name = "sale_price", precision = 12, scale = 2)
    private BigDecimal salePrice;

    @Column(name = "stock_quantity", nullable = false)
    private int stockQuantity = 0;

    @Column(name = "image_url", length = 500)
    private String imageUrl;

    @Column(name = "top_notes", length = 500)
    private String topNotes;

    @Column(name = "middle_notes", length = 500)
    private String middleNotes;

    @Column(name = "base_notes", length = 500)
    private String baseNotes;

    @Column(name = "scent_family", length = 100)
    private String scentFamily;

    @Column(name = "longevity_hours", precision = 4, scale = 1)
    private BigDecimal longevityHours;

    @Enumerated(EnumType.STRING)
    private Sillage sillage;

    @Column(name = "suitable_occasions", length = 500)
    private String suitableOccasions;

    @Column(name = "minimum_recommended_age")
    private Integer minimumRecommendedAge;

    @Column(name = "maximum_recommended_age")
    private Integer maximumRecommendedAge;

    @Column(nullable = false)
    private boolean featured = false;

    @Enumerated(EnumType.STRING)
    private ProductStatus status = ProductStatus.ACTIVE;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @OneToMany(mappedBy = "product", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    @OrderBy("sortOrder ASC")
    private List<ProductImage> images = new ArrayList<>();

    @OneToMany(mappedBy = "product", fetch = FetchType.LAZY)
    private List<Review> reviews = new ArrayList<>();

    @PrePersist
    public void prePersist() {
        LocalDateTime now = LocalDateTime.now();
        if (createdAt == null) createdAt = now;
        if (updatedAt == null) updatedAt = now;
        if (slug == null || slug.isBlank()) slug = Brand.toSlug(name);
        if (sku == null || sku.isBlank()) sku = "PS-" + System.currentTimeMillis();
    }

    @PreUpdate
    public void preUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public BigDecimal getEffectivePrice() {
        return (salePrice != null && salePrice.compareTo(BigDecimal.ZERO) > 0) ? salePrice : price;
    }

    public String getPrimaryImageUrl() {
        if (imageUrl != null && !imageUrl.isBlank()) return imageUrl;
        try {
            if (images != null && !images.isEmpty()) {
                return images.stream()
                        .filter(ProductImage::isPrimary)
                        .map(ProductImage::getImageUrl)
                        .findFirst()
                        .orElseGet(() -> images.get(0).getImageUrl());
            }
        } catch (Exception ignored) {}
        return "/images/placeholder-perfume.jpg";
    }

    public boolean isInStock() {
        return stockQuantity > 0 && status == ProductStatus.ACTIVE;
    }

    public enum Concentration { PARFUM, EDP, EDT, EDC, BODY_MIST, OTHER }
    public enum TargetGroup { MEN, WOMEN, UNISEX, KIDS, ALL }
    public enum Sillage { LIGHT, MODERATE, STRONG, VERY_STRONG }
    public enum ProductStatus { ACTIVE, INACTIVE, OUT_OF_STOCK }
}
