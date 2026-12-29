package com.perfumeshop.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "orders")
@Data
@NoArgsConstructor
public class Order {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "order_code", nullable = false, unique = true, length = 40)
    private String orderCode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "address_id")
    private Address address;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "coupon_id")
    private Coupon coupon;

    @Column(name = "recipient_name", nullable = false, length = 120)
    private String recipientName;

    @Column(name = "recipient_phone", nullable = false, length = 25)
    private String recipientPhone;

    @Column(name = "shipping_address", nullable = false, length = 600)
    private String shippingAddress;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal subtotal;

    @Column(name = "discount_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal discountAmount = BigDecimal.ZERO;

    @Column(name = "shipping_fee", nullable = false, precision = 12, scale = 2)
    private BigDecimal shippingFee = BigDecimal.ZERO;

    @Column(name = "total_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalAmount;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_method", nullable = false)
    private PaymentMethod paymentMethod = PaymentMethod.COD;

    @Enumerated(EnumType.STRING)
    @Column(name = "order_status", nullable = false)
    private OrderStatus orderStatus = OrderStatus.PENDING;

    @Column(name = "customer_note", length = 1000)
    private String customerNote;

    @Column(name = "shipping_carrier", length = 100)
    private String shippingCarrier;

    @Column(name = "tracking_code", length = 80)
    private String trackingCode;

    @Column(name = "current_location", length = 255)
    private String currentLocation;

    @Column(name = "tracking_note", length = 500)
    private String trackingNote;

    @Column(name = "estimated_delivery", length = 100)
    private String estimatedDelivery;

    @Column(name = "placed_at", nullable = false, updatable = false)
    private LocalDateTime placedAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private List<OrderItem> items = new ArrayList<>();

    @PrePersist
    public void prePersist() {
        LocalDateTime now = LocalDateTime.now();
        if (placedAt == null) placedAt = now;
        if (updatedAt == null) updatedAt = now;
        if (orderCode == null || orderCode.isBlank()) {
            orderCode = "ORD-" + System.currentTimeMillis();
        }
    }

    @PreUpdate
    public void preUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public enum PaymentMethod { COD, BANK_TRANSFER, QR, ONLINE }

    public enum OrderStatus {
        PENDING, CONFIRMED, PROCESSING, SHIPPING, COMPLETED, CANCELLED, RETURNED;

        public String getLabel() {
            return switch (this) {
                case PENDING -> "Chờ xác nhận";
                case CONFIRMED -> "Đã xác nhận";
                case PROCESSING -> "Đang xử lý";
                case SHIPPING -> "Đang giao hàng";
                case COMPLETED -> "Hoàn thành";
                case CANCELLED -> "Đã hủy";
                case RETURNED -> "Đã trả hàng";
            };
        }

        public String getCssClass() {
            return switch (this) {
                case PENDING -> "badge-warning";
                case CONFIRMED, PROCESSING -> "badge-info";
                case SHIPPING -> "badge-primary";
                case COMPLETED -> "badge-success";
                case CANCELLED, RETURNED -> "badge-danger";
            };
        }
    }
}
