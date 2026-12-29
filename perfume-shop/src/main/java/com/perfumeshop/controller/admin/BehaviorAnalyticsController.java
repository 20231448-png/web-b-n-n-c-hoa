package com.perfumeshop.controller.admin;

import com.perfumeshop.repository.BehaviorAnalyticsRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@Controller
@RequestMapping("/admin/analytics")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class BehaviorAnalyticsController {
    private final BehaviorAnalyticsRepository analytics;

    @GetMapping
    public String index(@RequestParam(defaultValue = "7") int days, Model model) {
        days = Math.max(1, Math.min(days, 90));
        LocalDateTime since = LocalDate.now().minusDays(days - 1L).atStartOfDay();
        model.addAttribute("days", days);
        model.addAttribute("totalEvents", analytics.countSince(since));
        model.addAttribute("visitors", analytics.countVisitorsSince(since));
        model.addAttribute("chatCount", analytics.countChatsSince(since));
        model.addAttribute("cartAdds", analytics.countCartAddsSince(since));
        model.addAttribute("purchaseEvents", analytics.countPurchasesSince(since));
        List<Map<String,Object>> eventRows = new ArrayList<>();
        for (Object[] row : analytics.countEventsByType(since)) {
            eventRows.add(Map.of("type", row[0].toString(), "count", row[1]));
        }
        model.addAttribute("eventRows", eventRows);
        List<Map<String,Object>> productRows = new ArrayList<>();
        for (Object[] row : analytics.topViewedProducts(since).stream().limit(10).toList()) {
            productRows.add(Map.of("id", row[0], "name", row[1], "slug", row[2] == null ? "" : row[2], "count", row[3]));
        }
        model.addAttribute("productRows", productRows);
        List<Map<String,Object>> searchRows = new ArrayList<>();
        for (Object[] row : analytics.topSearchTerms(since).stream().limit(10).toList()) {
            searchRows.add(Map.of("term", row[0], "count", row[1]));
        }
        model.addAttribute("searchRows", searchRows);
        return "admin/analytics";
    }
}
