package com.perfumeshop.repository;

import com.perfumeshop.entity.ChatbotOrderRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ChatbotOrderRequestRepository extends JpaRepository<ChatbotOrderRequest, Long> {
    List<ChatbotOrderRequest> findAllByOrderByCreatedAtDesc();
    long countByStatus(ChatbotOrderRequest.RequestStatus status);
}
