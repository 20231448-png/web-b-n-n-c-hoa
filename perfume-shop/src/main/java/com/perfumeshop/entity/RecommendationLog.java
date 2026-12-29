package com.perfumeshop.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "recommendation_logs")
@Data
@NoArgsConstructor
public class RecommendationLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "product_id", nullable = false)
    private Product product;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private RecommendationSource source;

    @Column(nullable = false, precision = 10, scale = 4)
    private BigDecimal score = BigDecimal.ZERO;

    @Column(length = 500)
    private String reason;

    @Column(name = "was_clicked", nullable = false)
    private boolean wasClicked = false;

    @Column(name = "was_added_to_cart", nullable = false)
    private boolean wasAddedToCart = false;

    @Column(name = "was_purchased", nullable = false)
    private boolean wasPurchased = false;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void prePersist() {
        if (createdAt == null) createdAt = LocalDateTime.now();
    }

    public enum RecommendationSource {
        HOME, PRODUCT_DETAIL, CART, SEARCH, CHATBOT, ACCOUNT
    }
}
