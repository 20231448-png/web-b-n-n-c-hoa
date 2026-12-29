package com.perfumeshop.controller.admin;

import com.perfumeshop.entity.ChatbotOrderRequest;
import com.perfumeshop.repository.ChatbotOrderRequestRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

@Controller
@RequestMapping("/admin/chatbot-orders")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class ChatbotOrderAdminController {
    private final ChatbotOrderRequestRepository repository;

    @GetMapping
    public String index(Model model) {
        model.addAttribute("requests", repository.findAllByOrderByCreatedAtDesc());
        model.addAttribute("pendingCount", repository.countByStatus(ChatbotOrderRequest.RequestStatus.PENDING));
        return "admin/chatbot-orders";
    }

    @PostMapping("/{id}/status")
    public String updateStatus(@PathVariable Long id, @RequestParam String status, RedirectAttributes ra) {
        try {
            ChatbotOrderRequest request = repository.findById(id).orElseThrow();
            request.setStatus(ChatbotOrderRequest.RequestStatus.valueOf(status));
            repository.save(request);
            ra.addFlashAttribute("successMsg", "Đã cập nhật trạng thái yêu cầu mua hàng.");
        } catch (Exception e) {
            ra.addFlashAttribute("errorMsg", "Không thể cập nhật yêu cầu mua hàng.");
        }
        return "redirect:/admin/chatbot-orders";
    }
}
