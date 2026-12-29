package com.perfumeshop.dto;

import com.perfumeshop.entity.Product;
import lombok.Data;

import java.math.BigDecimal;

@Data
public class ProductRecommendationDto {
    private Long id;
    private String name;
    private String slug;
    private String imageUrl;
    private BigDecimal price;
    private BigDecimal salePrice;
    private String brandName;
    private String scentFamily;
    private String reason;
    private double score;

    public static ProductRecommendationDto from(Product p, String reason, double score) {
        ProductRecommendationDto dto = new ProductRecommendationDto();
        dto.setId(p.getId());
        dto.setName(p.getName());
        dto.setSlug(p.getSlug());
        dto.setImageUrl(p.getPrimaryImageUrl());
        dto.setPrice(p.getPrice());
        dto.setSalePrice(p.getSalePrice());
        dto.setBrandName(p.getBrand() != null ? p.getBrand().getName() : "");
        dto.setScentFamily(p.getScentFamily());
        dto.setReason(reason);
        dto.setScore(score);
        return dto;
    }

    public BigDecimal getEffectivePrice() {
        return (salePrice != null && salePrice.compareTo(BigDecimal.ZERO) > 0) ? salePrice : price;
    }
}
