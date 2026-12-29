package com.perfumeshop.repository;

import com.perfumeshop.entity.UserBehaviorEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.time.LocalDateTime;
import java.util.List;

public interface BehaviorAnalyticsRepository extends JpaRepository<UserBehaviorEvent, Long> {
    @Query("select count(e) from UserBehaviorEvent e where e.occurredAt >= :since")
    long countSince(LocalDateTime since);

    @Query("select count(distinct coalesce(e.sessionKey, concat('user-', str(e.user.id)))) from UserBehaviorEvent e where e.occurredAt >= :since")
    long countVisitorsSince(LocalDateTime since);

    @Query("select e.eventType, count(e) from UserBehaviorEvent e where e.occurredAt >= :since group by e.eventType order by count(e) desc")
    List<Object[]> countEventsByType(LocalDateTime since);

    @Query(value = "select p.id, p.name, p.slug, count(*) from user_behavior_events e join products p on p.id=e.product_id where e.event_type='VIEW_PRODUCT' and e.occurred_at >= :since group by p.id,p.name,p.slug order by count(*) desc", nativeQuery = true)
    List<Object[]> topViewedProducts(LocalDateTime since);

    @Query(value = "select search_term, count(*) from user_behavior_events where event_type='SEARCH' and search_term is not null and occurred_at >= :since group by search_term order by count(*) desc", nativeQuery = true)
    List<Object[]> topSearchTerms(LocalDateTime since);

    @Query(value = "select count(*) from user_behavior_events where event_type='CHAT_INTERACTION' and occurred_at >= :since", nativeQuery = true)
    long countChatsSince(LocalDateTime since);

    @Query(value = "select count(*) from user_behavior_events where event_type='ADD_TO_CART' and occurred_at >= :since", nativeQuery = true)
    long countCartAddsSince(LocalDateTime since);

    @Query(value = "select count(*) from user_behavior_events where event_type='PURCHASE' and occurred_at >= :since", nativeQuery = true)
    long countPurchasesSince(LocalDateTime since);
}
