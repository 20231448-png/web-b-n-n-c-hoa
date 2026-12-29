package com.perfumeshop.controller;

import com.perfumeshop.entity.*;
import com.perfumeshop.repository.AddressRepository;
import com.perfumeshop.repository.CouponRepository;
import com.perfumeshop.service.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.math.BigDecimal;
import java.util.Optional;

@Controller
@RequiredArgsConstructor
public class CartController {

    private final CartService cartService;
    private final UserService userService;
    private final OrderService orderService;
    private final AddressRepository addressRepository;
    private final CouponRepository couponRepository;
    private final RecommendationService recommendationService;

    private User getUser(UserDetails principal) {
        return userService.findByUsername(principal.getUsername());
    }

    @GetMapping("/cart")
    public String viewCart(@AuthenticationPrincipal UserDetails principal, Model model) {
        if (principal == null) return "redirect:/login";
        User user = getUser(principal);
        Cart cart = cartService.getOrCreateCart(user);
        BigDecimal subtotal = cartService.calculateSubtotal(cart);

        model.addAttribute("cart", cart);
        model.addAttribute("subtotal", subtotal);
        model.addAttribute("cartCount", cart.getItems().stream().mapToInt(CartItem::getQuantity).sum());
        model.addAttribute("currentUser", user);
        model.addAttribute("recommendations",
                recommendationService.getRecommendations(user.getId(), RecommendationLog.RecommendationSource.CART, 4));
        return "cart/cart";
    }

    @PostMapping("/cart/add")
    public String addToCart(@RequestParam Long productId,
                            @RequestParam(defaultValue = "1") int quantity,
                            @AuthenticationPrincipal UserDetails principal,
                            RedirectAttributes redirectAttributes) {
        if (principal == null) return "redirect:/login";
        try {
            User user = getUser(principal);
            cartService.addItem(user, productId, quantity);
            // Track behavior
            recommendationService.trackEvent(user.getId(), null, productId,
                    UserBehaviorEvent.EventType.ADD_TO_CART, null);
            redirectAttributes.addFlashAttribute("successMsg", "Đã thêm vào giỏ hàng!");
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("errorMsg", e.getMessage());
        }
        return "redirect:/cart";
    }

    @PostMapping("/cart/add/ajax")
    @ResponseBody
    public java.util.Map<String, Object> addToCartAjax(@RequestParam Long productId,
                                                        @RequestParam(defaultValue = "1") int quantity,
                                                        @AuthenticationPrincipal UserDetails principal) {
        java.util.Map<String, Object> result = new java.util.HashMap<>();
        if (principal == null) {
            result.put("requireLogin", true);
            return result;
        }
        try {
            User user = getUser(principal);
            cartService.addItem(user, productId, quantity);
            recommendationService.trackEvent(user.getId(), null, productId,
                    UserBehaviorEvent.EventType.ADD_TO_CART, null);
            Cart cart = cartService.getOrCreateCart(user);
            int count = cart.getItems().stream().mapToInt(CartItem::getQuantity).sum();
            result.put("success", true);
            result.put("cartCount", count);
            result.put("message", "Đã thêm vào giỏ hàng!");
        } catch (Exception e) {
            result.put("success", false);
            result.put("message", e.getMessage());
        }
        return result;
    }

    @PostMapping("/cart/update")
    public String updateCart(@RequestParam Long itemId,
                             @RequestParam int quantity,
                             @AuthenticationPrincipal UserDetails principal,
                             RedirectAttributes redirectAttributes) {
        if (principal == null) return "redirect:/login";
        try {
            User user = getUser(principal);
            cartService.updateItemQuantity(user, itemId, quantity);
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("errorMsg", e.getMessage());
        }
        return "redirect:/cart";
    }

    @PostMapping("/cart/remove")
    public String removeFromCart(@RequestParam Long itemId,
                                 @AuthenticationPrincipal UserDetails principal,
                                 RedirectAttributes redirectAttributes) {
        if (principal == null) return "redirect:/login";
        try {
            User user = getUser(principal);
            cartService.removeItem(user, itemId);
            redirectAttributes.addFlashAttribute("successMsg", "Đã xóa sản phẩm khỏi giỏ hàng");
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("errorMsg", e.getMessage());
        }
        return "redirect:/cart";
    }

    @GetMapping("/checkout")
    public String checkoutPage(@AuthenticationPrincipal UserDetails principal, Model model) {
        if (principal == null) return "redirect:/login";
        User user = getUser(principal);
        Cart cart = cartService.getOrCreateCart(user);
        if (cart.getItems().isEmpty()) return "redirect:/cart";

        BigDecimal subtotal = cartService.calculateSubtotal(cart);
        BigDecimal shipping = subtotal.compareTo(BigDecimal.valueOf(500000)) >= 0
                ? BigDecimal.ZERO : BigDecimal.valueOf(30000);

        model.addAttribute("cart", cart);
        model.addAttribute("subtotal", subtotal);
        model.addAttribute("shippingFee", shipping);
        model.addAttribute("total", subtotal.add(shipping));
        model.addAttribute("addresses", addressRepository.findByUserIdOrderByIsDefaultDescCreatedAtDesc(user.getId()));
        model.addAttribute("currentUser", user);
        model.addAttribute("cartCount", cart.getItems().stream().mapToInt(CartItem::getQuantity).sum());
        return "cart/checkout";
    }

    @PostMapping("/checkout")
    public String placeOrder(@RequestParam(required = false) Long addressId,
                             @RequestParam(required = false) String couponCode,
                             @RequestParam String recipientName,
                             @RequestParam String recipientPhone,
                             @RequestParam String shippingAddress,
                             @RequestParam(required = false) String customerNote,
                             @AuthenticationPrincipal UserDetails principal,
                             RedirectAttributes redirectAttributes) {
        if (principal == null) return "redirect:/login";
        try {
            User user = getUser(principal);
            Order order = orderService.placeOrder(user, addressId, couponCode,
                    recipientName, recipientPhone, shippingAddress, customerNote);
            // Track purchases
            recommendationService.trackEvent(user.getId(), null, null,
                    UserBehaviorEvent.EventType.PURCHASE, null);
            redirectAttributes.addFlashAttribute("successMsg",
                    "Đặt hàng thành công! Mã đơn: " + order.getOrderCode());
            return "redirect:/account/orders/" + order.getId();
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("errorMsg", e.getMessage());
            return "redirect:/checkout";
        }
    }

    @PostMapping("/cart/coupon")
    @ResponseBody
    public java.util.Map<String, Object> applyCoupon(@RequestParam String code,
                                                      @RequestParam BigDecimal subtotal) {
        java.util.Map<String, Object> result = new java.util.HashMap<>();
        Optional<Coupon> couponOpt = couponRepository.findByCodeIgnoreCase(code.trim());
        if (couponOpt.isEmpty() || !couponOpt.get().isValid()) {
            result.put("valid", false);
            result.put("message", "Mã giảm giá không hợp lệ hoặc đã hết hạn");
        } else {
            Coupon coupon = couponOpt.get();
            if (subtotal.compareTo(coupon.getMinimumOrderValue()) < 0) {
                result.put("valid", false);
                result.put("message", String.format("Đơn hàng tối thiểu %,.0f VND để dùng mã này", coupon.getMinimumOrderValue()));
            } else {
                BigDecimal discount = coupon.calculateDiscount(subtotal);
                result.put("valid", true);
                result.put("discount", discount);
                result.put("message", String.format("Áp dụng thành công! Giảm %,.0f VND", discount));
            }
        }
        return result;
    }
}
