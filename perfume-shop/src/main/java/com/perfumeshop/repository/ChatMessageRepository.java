package com.perfumeshop.repository;

import com.perfumeshop.entity.ChatMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {

    List<ChatMessage> findTop10BySessionIdOrderByCreatedAtDesc(Long sessionId);

    // Lấy toàn bộ tin nhắn của một phiên theo thứ tự cũ đến mới
    List<ChatMessage> findBySessionIdOrderByCreatedAtAsc(Long sessionId);
}