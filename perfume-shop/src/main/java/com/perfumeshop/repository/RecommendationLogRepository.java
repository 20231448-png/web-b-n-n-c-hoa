package com.perfumeshop.repository;

import com.perfumeshop.entity.RecommendationLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface RecommendationLogRepository extends JpaRepository<RecommendationLog, Long> {
    List<RecommendationLog> findByUserIdAndSourceOrderByScoreDesc(Long userId, RecommendationLog.RecommendationSource source);
    void deleteByUserId(Long userId);
}
