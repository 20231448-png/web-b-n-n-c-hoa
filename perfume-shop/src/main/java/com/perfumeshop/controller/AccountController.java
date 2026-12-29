package com.perfumeshop.controller;

import com.perfumeshop.entity.*;
import com.perfumeshop.repository.AddressRepository;
import com.perfumeshop.repository.UserBehaviorEventRepository;
import com.perfumeshop.service.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

@Controller
@RequestMapping("/account")
@RequiredArgsConstructor
public class AccountController {

    private final UserService userService;
    private final OrderService orderService;
    private final WishlistService wishlistService;
    private final AddressRepository addressRepository;
    private final RecommendationService recommendationService;
    private final CartService cartService;
    private final PasswordEncoder passwordEncoder;
    private final com.perfumeshop.service.ProductService productService;

    private User getUser(UserDetails principal) {
        return userService.findByUsername(principal.getUsername());
    }

    @GetMapping
    public String accountHome(@AuthenticationPrincipal UserDetails principal, Model model) {
        if (principal == null) return "redirect:/login";
        User user = getUser(principal);
        model.addAttribute("currentUser", user);
        model.addAttribute("orders", orderService.getOrdersByUser(user));
        model.addAttribute("wishlistCount", wishlistService.countWishlist(user.getId()));
        model.addAttribute("cartCount", cartService.getCartItemCount(user));
        model.addAttribute("recommendations",
                recommendationService.getRecommendations(user.getId(), RecommendationLog.RecommendationSource.ACCOUNT, 6));
        return "account/profile";
    }

    @PostMapping("/profile")
    public String updateProfile(@RequestParam String fullName,
                                @RequestParam(required = false) String phone,
                                @RequestParam(required = false) String gender,
                                @AuthenticationPrincipal UserDetails principal,
                                RedirectAttributes redirectAttributes) {
        if (principal == null) return "redirect:/login";
        try {
            User user = getUser(principal);
            userService.updateProfile(user.getId(), fullName, phone, gender);
            redirectAttributes.addFlashAttribute("successMsg", "Cập nhật hồ sơ thành công!");
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("errorMsg", e.getMessage());
        }
        return "redirect:/account";
    }

    @PostMapping("/change-password")
    public String changePassword(@RequestParam String oldPassword,
                                 @RequestParam String newPassword,
                                 @RequestParam String confirmPassword,
                                 @AuthenticationPrincipal UserDetails principal,
                                 RedirectAttributes redirectAttributes) {
        if (principal == null) return "redirect:/login";
        if (!newPassword.equals(confirmPassword)) {
            redirectAttributes.addFlashAttribute("errorMsg", "Mật khẩu xác nhận không khớp");
            return "redirect:/account";
        }
        try {
            User user = getUser(principal);
            userService.changePassword(user.getId(), oldPassword, newPassword, passwordEncoder);
            redirectAttributes.addFlashAttribute("successMsg", "Đổi mật khẩu thành công!");
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("errorMsg", e.getMessage());
        }
        return "redirect:/account";
    }

    @GetMapping("/orders")
    public String orderHistory(@AuthenticationPrincipal UserDetails principal, Model model) {
        if (principal == null) return "redirect:/login";
        User user = getUser(principal);
        model.addAttribute("currentUser", user);
        model.addAttribute("orders", orderService.getOrdersByUser(user));
        model.addAttribute("cartCount", cartService.getCartItemCount(user));
        return "account/orders";
    }

    @GetMapping("/orders/{orderId}")
    public String orderDetail(@PathVariable Long orderId,
                              @AuthenticationPrincipal UserDetails principal,
                              Model model) {
        if (principal == null) return "redirect:/login";
        User user = getUser(principal);
        Order order = orderService.findById(orderId)
                .filter(o -> o.getUser().getId().equals(user.getId()))
                .orElseThrow(() -> new RuntimeException("Không tìm thấy đơn hàng"));
        model.addAttribute("order", order);
        model.addAttribute("trackingHistory", orderService.getTrackingHistory(orderId));
        model.addAttribute("currentUser", user);
        model.addAttribute("cartCount", cartService.getCartItemCount(user));
        return "account/order-detail";
    }

    @PostMapping("/orders/{orderId}/cancel")
    public String cancelOrder(@PathVariable Long orderId,
                              @AuthenticationPrincipal UserDetails principal,
                              RedirectAttributes redirectAttributes) {
        if (principal == null) return "redirect:/login";
        try {
            User user = getUser(principal);
            orderService.cancelOrder(orderId, user);
            redirectAttributes.addFlashAttribute("successMsg", "Đơn hàng đã được hủy thành công");
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("errorMsg", e.getMessage());
        }
        return "redirect:/account/orders/" + orderId;
    }

    @GetMapping("/wishlist")
    public String wishlist(@AuthenticationPrincipal UserDetails principal, Model model) {
        if (principal == null) return "redirect:/login";
        User user = getUser(principal);
        model.addAttribute("currentUser", user);
        model.addAttribute("wishlistItems", wishlistService.getWishlist(user.getId()));
        model.addAttribute("cartCount", cartService.getCartItemCount(user));
        return "account/wishlist";
    }

    @PostMapping("/wishlist/toggle")
    @ResponseBody
    public java.util.Map<String, Object> toggleWishlist(@RequestParam Long productId,
                                                         @AuthenticationPrincipal UserDetails principal) {
        java.util.Map<String, Object> result = new java.util.HashMap<>();
        if (principal == null) {
            result.put("error", "Vui lòng đăng nhập");
            return result;
        }
        try {
            User user = getUser(principal);
            Product product = productService.findById(productId)
                    .orElseThrow(() -> new RuntimeException("Sản phẩm không tồn tại"));
            boolean added = wishlistService.toggleWishlist(user, product);
            if (added) {
                recommendationService.trackEvent(user.getId(), null, productId,
                        UserBehaviorEvent.EventType.ADD_TO_WISHLIST, null);
            }
            result.put("added", added);
            result.put("count", wishlistService.countWishlist(user.getId()));
        } catch (Exception e) {
            result.put("error", e.getMessage());
        }
        return result;
    }

    @GetMapping("/addresses")
    public String addresses(@AuthenticationPrincipal UserDetails principal, Model model) {
        if (principal == null) return "redirect:/login";
        User user = getUser(principal);
        model.addAttribute("currentUser", user);
        model.addAttribute("addresses", addressRepository.findByUserIdOrderByIsDefaultDescCreatedAtDesc(user.getId()));
        model.addAttribute("cartCount", cartService.getCartItemCount(user));
        return "account/addresses";
    }

    @PostMapping("/addresses/add")
    public String addAddress(@RequestParam String recipientName,
                             @RequestParam String phone,
                             @RequestParam String province,
                             @RequestParam String district,
                             @RequestParam(required = false) String ward,
                             @RequestParam String addressLine,
                             @RequestParam(defaultValue = "false") boolean isDefault,
                             @AuthenticationPrincipal UserDetails principal,
                             RedirectAttributes redirectAttributes) {
        if (principal == null) return "redirect:/login";
        try {
            User user = getUser(principal);
            if (isDefault) {
                addressRepository.findByUserIdAndIsDefaultTrue(user.getId())
                        .ifPresent(a -> { a.setDefault(false); addressRepository.save(a); });
            }
            Address address = new Address();
            address.setUser(user);
            address.setRecipientName(recipientName);
            address.setPhone(phone);
            address.setProvince(province);
            address.setDistrict(district);
            address.setWard(ward);
            address.setAddressLine(addressLine);
            address.setDefault(isDefault || addressRepository.countByUserId(user.getId()) == 0);
            addressRepository.save(address);
            redirectAttributes.addFlashAttribute("successMsg", "Thêm địa chỉ thành công!");
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("errorMsg", e.getMessage());
        }
        return "redirect:/account/addresses";
    }

    @PostMapping("/addresses/{id}/delete")
    public String deleteAddress(@PathVariable Long id,
                                @AuthenticationPrincipal UserDetails principal,
                                RedirectAttributes redirectAttributes) {
        if (principal == null) return "redirect:/login";
        try {
            User user = getUser(principal);
            Address address = addressRepository.findById(id)
                    .filter(a -> a.getUser().getId().equals(user.getId()))
                    .orElseThrow(() -> new RuntimeException("Địa chỉ không tồn tại"));
            addressRepository.delete(address);
            redirectAttributes.addFlashAttribute("successMsg", "Đã xóa địa chỉ");
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("errorMsg", e.getMessage());
        }
        return "redirect:/account/addresses";
    }

    @PostMapping("/personalization")
    public String togglePersonalization(@RequestParam boolean enabled,
                                        @AuthenticationPrincipal UserDetails principal,
                                        RedirectAttributes redirectAttributes) {
        if (principal == null) return "redirect:/login";
        User user = getUser(principal);
        userService.togglePersonalization(user.getId(), enabled);
        redirectAttributes.addFlashAttribute("successMsg",
                enabled ? "Đã bật cá nhân hóa" : "Đã tắt cá nhân hóa");
        return "redirect:/account";
    }

    @GetMapping("/recommendations")
    public String recommendationsPage(@AuthenticationPrincipal UserDetails principal, Model model) {
        if (principal == null) return "redirect:/login";
        User user = getUser(principal);
        model.addAttribute("currentUser", user);
        model.addAttribute("recommendations",
                recommendationService.getRecommendations(user.getId(), RecommendationLog.RecommendationSource.ACCOUNT, 12));
        model.addAttribute("cartCount", cartService.getCartItemCount(user));
        return "account/recommendations";
    }
}
