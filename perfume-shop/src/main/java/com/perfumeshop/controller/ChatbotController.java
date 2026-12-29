package com.perfumeshop.controller;

import com.perfumeshop.entity.User;
import com.perfumeshop.entity.UserBehaviorEvent;
import com.perfumeshop.service.ChatbotService;
import com.perfumeshop.service.UserService;
import com.perfumeshop.service.RecommendationService;

import jakarta.servlet.http.HttpSession;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@RestController
@RequestMapping("/api/chat")
@RequiredArgsConstructor
public class ChatbotController {

    private final ChatbotService chatbotService;
    private final UserService userService;
    private final RecommendationService recommendationService;

    private Long getCurrentUserId(UserDetails principal) {

        if (principal == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Vui lòng đăng nhập."
            );
        }

        User user = userService.findByUsername(principal.getUsername());

        return user.getId();
    }

    // Gửi tin nhắn
    @PostMapping("/message")
    public Map<String, Object> sendMessage(
            @RequestBody Map<String, Object> request,
            @AuthenticationPrincipal UserDetails principal,
            HttpSession httpSession) {

        String message = request.get("message") == null
                ? ""
                : request.get("message").toString();

        Long sessionId = null;

        if (request.get("sessionId") != null
                && !request.get("sessionId").toString().isBlank()) {

            try {
                sessionId = Long.valueOf(
                        request.get("sessionId").toString()
                );
            } catch (NumberFormatException ex) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "sessionId không hợp lệ"
                );
            }
        }

        Long userId = null;

        if (principal != null) {
            userId = getCurrentUserId(principal);
        }

        recommendationService.trackEvent(
                userId,
                "ps-" + httpSession.getId(),
                null,
                UserBehaviorEvent.EventType.CHAT_INTERACTION,
                null
        );

        return chatbotService.chat(userId, sessionId, message);
    }

    // Lấy danh sách cuộc hội thoại
    @GetMapping("/sessions")
    public Map<String, Object> getSessions(
            @AuthenticationPrincipal UserDetails principal) {

        Long userId = getCurrentUserId(principal);

        return Map.of(
                "sessions",
                chatbotService.getChatSessions(userId)
        );
    }

    // Lấy nội dung cuộc hội thoại
    @GetMapping("/sessions/{sessionId}/messages")
    public Map<String, Object> getMessages(
            @PathVariable Long sessionId,
            @AuthenticationPrincipal UserDetails principal) {

        Long userId = getCurrentUserId(principal);

        return Map.of(
                "messages",
                chatbotService.getChatMessages(userId, sessionId)
        );
    }
}