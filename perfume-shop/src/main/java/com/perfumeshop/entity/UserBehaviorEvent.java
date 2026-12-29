package com.perfumeshop.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "user_behavior_events")
@Data
@NoArgsConstructor
public class UserBehaviorEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(name = "session_key", length = 128)
    private String sessionKey;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "product_id")
    private Product product;

    @Enumerated(EnumType.STRING)
    @Column(name = "event_type", nullable = false)
    private EventType eventType;

    @Column(name = "search_term", length = 255)
    private String searchTerm;

    @Column(columnDefinition = "LONGTEXT")
    private String metadata;

    @Column(name = "event_weight", nullable = false, precision = 6, scale = 2)
    private BigDecimal eventWeight = BigDecimal.ONE;

    @Column(name = "occurred_at", nullable = false, updatable = false)
    private LocalDateTime occurredAt;

    @PrePersist
    public void prePersist() {
        if (occurredAt == null) occurredAt = LocalDateTime.now();
    }

    public enum EventType {
        PAGE_VIEW, VIEW_PRODUCT, SEARCH, FILTER,
        ADD_TO_WISHLIST, ADD_TO_CART, REMOVE_FROM_CART,
        PURCHASE, CLICK_RECOMMENDATION, CHAT_INTERACTION
    }
}
