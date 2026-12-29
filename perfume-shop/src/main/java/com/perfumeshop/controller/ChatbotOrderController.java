package com.perfumeshop.controller;

import com.perfumeshop.entity.ChatbotOrderRequest;
import com.perfumeshop.entity.Order;
import com.perfumeshop.entity.Product;
import com.perfumeshop.entity.User;
import com.perfumeshop.repository.ChatbotOrderRequestRepository;
import com.perfumeshop.repository.ProductRepository;
import com.perfumeshop.service.OrderService;
import com.perfumeshop.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/chat")
@RequiredArgsConstructor
public class ChatbotOrderController {
    private final ChatbotOrderRequestRepository requestRepository;
    private final ProductRepository productRepository;
    private final UserService userService;
    private final OrderService orderService;

    @PostMapping("/order-request")
    @Transactional
    public Map<String, Object> createRequest(@RequestBody Map<String, Object> body,
                                             @AuthenticationPrincipal UserDetails principal) {
        if (principal == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Vui lòng đăng nhập để gửi yêu cầu đặt hàng qua chatbot."
            );
        }

        User user = userService.findByUsername(principal.getUsername());

        Long productId = parseLong(body.get("productId"), "Sản phẩm không hợp lệ");
        int quantity;
        try { quantity = Integer.parseInt(String.valueOf(body.getOrDefault("quantity", "1"))); }
        catch (Exception e) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Số lượng không hợp lệ"); }
        if (quantity < 1 || quantity > 20) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Số lượng phải từ 1 đến 20");

        String name = clean(body.get("name"), 120, "Vui lòng nhập họ tên");
        String phone = clean(body.get("phone"), 25, "Vui lòng nhập số điện thoại");
        String address = clean(body.get("address"), 600, "Vui lòng nhập địa chỉ");
        String note = body.get("note") == null ? "" : body.get("note").toString().trim();
        if (note.length() > 1000) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ghi chú quá dài");
        if (!phone.matches("[0-9+ .()-]{9,20}")) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Số điện thoại không hợp lệ");

        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy sản phẩm"));
        if (product.getStatus() != Product.ProductStatus.ACTIVE || product.getStockQuantity() < quantity)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Sản phẩm hiện không đủ số lượng tồn kho");

        ChatbotOrderRequest request = new ChatbotOrderRequest();
        request.setProduct(product);
        request.setCustomerName(name);
        request.setCustomerPhone(phone);
        request.setCustomerAddress(address);
        request.setQuantity(quantity);
        request.setUnitPrice(product.getEffectivePrice());
        request.setCustomerNote(note);
        request.setUser(user);
        request.setStatus(ChatbotOrderRequest.RequestStatus.PENDING);
        ChatbotOrderRequest saved = requestRepository.save(request);

        // Tự động tạo đơn hàng trong tài khoản người dùng
        Order createdOrder = orderService.createOrderFromChatbot(
                user, product, quantity, name, phone, address, note
        );

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("success", true);
        result.put("requestId", saved.getId());
        result.put("orderId", createdOrder.getId());
        result.put("orderCode", createdOrder.getOrderCode());
        result.put("message", "Đã gửi yêu cầu mua hàng và tự động tạo đơn " + createdOrder.getOrderCode() + " trong mục Đơn hàng của tài khoản bạn.");
        return result;
    }

    private Long parseLong(Object value, String message) {
        try { return Long.valueOf(String.valueOf(value)); }
        catch (Exception e) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, message); }
    }
    private String clean(Object value, int max, String error) {
        String s = value == null ? "" : value.toString().trim();
        if (s.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, error);
        if (s.length() > max) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thông tin vượt quá độ dài cho phép");
        return s;
    }
}
