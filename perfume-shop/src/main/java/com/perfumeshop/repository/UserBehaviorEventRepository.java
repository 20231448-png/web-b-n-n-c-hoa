package com.perfumeshop.repository;

import com.perfumeshop.entity.UserBehaviorEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface UserBehaviorEventRepository extends JpaRepository<UserBehaviorEvent, Long> {

    List<UserBehaviorEvent> findByUserIdOrderByOccurredAtDesc(Long userId);

    @Query("SELECT e FROM UserBehaviorEvent e WHERE e.user.id = :userId " +
           "AND e.occurredAt >= :since ORDER BY e.occurredAt DESC")
    List<UserBehaviorEvent> findRecentByUserId(@Param("userId") Long userId,
                                               @Param("since") LocalDateTime since);

    @Query("SELECT e.product.id, SUM(e.eventWeight) as totalWeight " +
           "FROM UserBehaviorEvent e WHERE e.user.id = :userId AND e.product IS NOT NULL " +
           "GROUP BY e.product.id ORDER BY totalWeight DESC")
    List<Object[]> findTopProductScoresByUser(@Param("userId") Long userId);

    @Query("SELECT e.product.scentFamily, SUM(e.eventWeight) as totalWeight " +
           "FROM UserBehaviorEvent e WHERE e.user.id = :userId AND e.product IS NOT NULL " +
           "AND e.product.scentFamily IS NOT NULL " +
           "GROUP BY e.product.scentFamily ORDER BY totalWeight DESC")
    List<Object[]> findTopScentFamiliesByUser(@Param("userId") Long userId);

    @Query("SELECT e.product.brand.id, SUM(e.eventWeight) as totalWeight " +
           "FROM UserBehaviorEvent e WHERE e.user.id = :userId AND e.product IS NOT NULL " +
           "GROUP BY e.product.brand.id ORDER BY totalWeight DESC")
    List<Object[]> findTopBrandsByUser(@Param("userId") Long userId);

    void deleteByUserId(Long userId);
}
