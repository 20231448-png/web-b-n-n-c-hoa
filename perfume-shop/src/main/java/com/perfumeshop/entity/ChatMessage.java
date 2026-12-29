package com.perfumeshop.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "chat_messages")
@Data
@NoArgsConstructor
public class ChatMessage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "chat_session_id", nullable = false)
    private ChatSession session;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private MessageRole sender;

    @Column(name = "message_text", nullable = false, columnDefinition = "TEXT")
    private String messageText;

    @Column(name = "related_product_ids", columnDefinition = "LONGTEXT")
    private String relatedProductIds;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void prePersist() {
        if (createdAt == null) createdAt = LocalDateTime.now();
    }

    // Convenience getters matching code that uses getContent()/getRole()
    public String getContent() { return messageText; }
    public void setContent(String c) { this.messageText = c; }
    public MessageRole getRole() { return sender; }
    public void setRole(MessageRole r) { this.sender = r; }

    public enum MessageRole { USER, ASSISTANT, SYSTEM }
}
