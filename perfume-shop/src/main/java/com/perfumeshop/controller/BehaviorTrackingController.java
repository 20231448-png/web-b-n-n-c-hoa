package com.perfumeshop.controller;

import com.perfumeshop.entity.User;
import com.perfumeshop.entity.UserBehaviorEvent;
import com.perfumeshop.service.RecommendationService;
import com.perfumeshop.service.UserService;
import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/behavior")
@RequiredArgsConstructor
public class BehaviorTrackingController {
    private final RecommendationService recommendationService;
    private final UserService userService;

    @PostMapping("/track")
    public Map<String, Object> track(@RequestBody Map<String, Object> body,
                                     HttpSession session,
                                     @AuthenticationPrincipal UserDetails principal) {
        String type = String.valueOf(body.getOrDefault("eventType", ""));
        UserBehaviorEvent.EventType eventType;
        try { eventType = UserBehaviorEvent.EventType.valueOf(type); }
        catch (Exception ex) { return Map.of("success", false, "message", "Loại hành vi không hợp lệ"); }
        // Các hành vi này đã được ghi ở controller nghiệp vụ khi khách đăng nhập; tránh đếm trùng.
        if (principal != null && (eventType == UserBehaviorEvent.EventType.VIEW_PRODUCT
                || eventType == UserBehaviorEvent.EventType.SEARCH
                || eventType == UserBehaviorEvent.EventType.ADD_TO_CART)) {
            return Map.of("success", true);
        }
        Long productId = null;
        try { if (body.get("productId") != null) productId = Long.valueOf(body.get("productId").toString()); }
        catch (NumberFormatException ignored) { }
        String searchTerm = body.get("searchTerm") == null ? null : body.get("searchTerm").toString();
        Long userId = null;
        if (principal != null) {
            User user = userService.findByUsername(principal.getUsername());
            userId = user.getId();
        }
        String sessionKey = "ps-" + session.getId();
        recommendationService.trackEvent(userId, sessionKey, productId, eventType, searchTerm);
        return Map.of("success", true);
    }
}
