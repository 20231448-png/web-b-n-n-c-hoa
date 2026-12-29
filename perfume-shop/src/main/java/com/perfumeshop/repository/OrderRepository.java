package com.perfumeshop.repository;

import com.perfumeshop.entity.Order;
import com.perfumeshop.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface OrderRepository extends JpaRepository<Order, Long> {

    Optional<Order> findByOrderCode(String orderCode);

    List<Order> findByUserOrderByPlacedAtDesc(User user);

    Page<Order> findByUserOrderByPlacedAtDesc(User user, Pageable pageable);

    Page<Order> findAllByOrderByPlacedAtDesc(Pageable pageable);

    Page<Order> findByOrderStatusOrderByPlacedAtDesc(Order.OrderStatus status, Pageable pageable);

    @Query("SELECT o FROM Order o WHERE " +
           "(:status IS NULL OR o.orderStatus = :status) AND " +
           "(:q IS NULL OR :q = '' OR LOWER(o.orderCode) LIKE LOWER(CONCAT('%', :q, '%')) " +
           "OR LOWER(o.recipientName) LIKE LOWER(CONCAT('%', :q, '%')) " +
           "OR LOWER(o.recipientPhone) LIKE LOWER(CONCAT('%', :q, '%')) " +
           "OR LOWER(COALESCE(o.trackingCode, '')) LIKE LOWER(CONCAT('%', :q, '%'))) " +
           "ORDER BY o.placedAt DESC")
    Page<Order> searchOrders(@Param("status") Order.OrderStatus status,
                             @Param("q") String q,
                             Pageable pageable);

    long countByOrderStatus(Order.OrderStatus status);

    @Query("SELECT COALESCE(SUM(o.totalAmount), 0) FROM Order o WHERE o.orderStatus = 'COMPLETED' " +
           "AND o.placedAt BETWEEN :from AND :to")
    BigDecimal sumRevenueByDateRange(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    @Query("SELECT COUNT(o) FROM Order o WHERE o.placedAt BETWEEN :from AND :to")
    long countOrdersByDateRange(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    @Query("SELECT COALESCE(SUM(o.totalAmount), 0) FROM Order o WHERE o.orderStatus = 'COMPLETED'")
    BigDecimal calculateTotalRevenue();

    @Query(value = "SELECT MONTH(placed_at) as month, YEAR(placed_at) as year, SUM(total_amount) as revenue " +
                   "FROM orders WHERE placed_at >= DATE_SUB(NOW(), INTERVAL 12 MONTH) AND order_status = 'COMPLETED' " +
                   "GROUP BY YEAR(placed_at), MONTH(placed_at) ORDER BY year, month",
           nativeQuery = true)
    List<Object[]> getMonthlyRevenue();

    @Query("SELECT o.orderStatus, COUNT(o) FROM Order o GROUP BY o.orderStatus")
    List<Object[]> countGroupByStatus();

    List<Order> findByUserIdOrderByPlacedAtDesc(Long userId);
}
