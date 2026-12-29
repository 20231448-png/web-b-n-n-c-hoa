package com.perfumeshop.controller.admin;

import com.perfumeshop.entity.*;
import com.perfumeshop.repository.*;
import com.perfumeshop.service.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Controller
@RequestMapping("/admin")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminController {

    private final ProductService productService;
    private final OrderService orderService;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final OrderRepository orderRepository;
    private final BrandRepository brandRepository;
    private final CategoryRepository categoryRepository;
    private final ReviewRepository reviewRepository;
    private final CouponRepository couponRepository;
    private final RoleRepository roleRepository;

    @GetMapping({"", "/", "/dashboard"})
    public String dashboard(Model model) {
        // Basic stats
        model.addAttribute("totalProducts", productService.countActive());
        model.addAttribute("totalUsers", userRepository.count());
        model.addAttribute("totalOrders", orderRepository.count());
        model.addAttribute("pendingOrders", orderRepository.countByOrderStatus(Order.OrderStatus.PENDING));
        model.addAttribute("pendingReviews", reviewRepository.countByStatus(Review.ReviewStatus.PENDING));

        // Revenue
        BigDecimal totalRevenue = orderRepository.calculateTotalRevenue();
        model.addAttribute("totalRevenue", totalRevenue != null ? totalRevenue : BigDecimal.ZERO);

        LocalDateTime monthStart = LocalDateTime.now().withDayOfMonth(1).withHour(0).withMinute(0).withSecond(0);
        BigDecimal monthRevenue = orderRepository.sumRevenueByDateRange(monthStart, LocalDateTime.now());
        model.addAttribute("monthRevenue", monthRevenue != null ? monthRevenue : BigDecimal.ZERO);

        // Order status breakdown
        model.addAttribute("confirmedOrders", orderRepository.countByOrderStatus(Order.OrderStatus.CONFIRMED));
        model.addAttribute("completedOrders", orderRepository.countByOrderStatus(Order.OrderStatus.COMPLETED));
        model.addAttribute("cancelledOrders", orderRepository.countByOrderStatus(Order.OrderStatus.CANCELLED));

        // Inventory alerts
        long outOfStockCount = productRepository.countByStatus(Product.ProductStatus.OUT_OF_STOCK);
        model.addAttribute("outOfStockCount", outOfStockCount);
        List<Product> lowStockProducts = productRepository
                .findByStockQuantityLessThanAndStatusOrderByStockQuantityAsc(10, Product.ProductStatus.ACTIVE);
        model.addAttribute("lowStockProducts", lowStockProducts.stream().limit(5).toList());
        model.addAttribute("lowStockCount", lowStockProducts.size());

        // Top selling products
        try {
            model.addAttribute("topProducts", productRepository.findTopSellingProducts());
        } catch (Exception e) {
            model.addAttribute("topProducts", List.of());
        }

        // Monthly revenue for chart
        try {
            model.addAttribute("monthlyRevenue", orderRepository.getMonthlyRevenue());
        } catch (Exception e) {
            model.addAttribute("monthlyRevenue", List.of());
        }

        // Recent orders
        model.addAttribute("recentOrders", orderRepository.findAllByOrderByPlacedAtDesc(PageRequest.of(0, 8)).getContent());

        return "admin/dashboard";
    }

    /* ═══════════════════════ INVENTORY ═══════════════════════ */
    @GetMapping("/inventory")
    public String inventory(Model model) {
        List<Product> lowStock = productRepository
                .findByStockQuantityLessThanAndStatusOrderByStockQuantityAsc(10, Product.ProductStatus.ACTIVE);
        List<Product> outOfStock = productRepository
                .findByStatusOrderByStockQuantityAsc(Product.ProductStatus.OUT_OF_STOCK);
        model.addAttribute("lowStockProducts", lowStock);
        model.addAttribute("outOfStockProducts", outOfStock);
        model.addAttribute("lowStockCount", lowStock.size());
        model.addAttribute("outOfStockCount", outOfStock.size());
        model.addAttribute("totalProducts", productRepository.count());
        return "admin/inventory";
    }

    @PostMapping("/inventory/update-stock")
    public String updateStock(@RequestParam Long productId,
                              @RequestParam int quantity,
                              RedirectAttributes ra) {
        productRepository.findById(productId).ifPresent(p -> {
            p.setStockQuantity(quantity);
            if (quantity <= 0) {
                p.setStatus(Product.ProductStatus.OUT_OF_STOCK);
            } else if (p.getStatus() == Product.ProductStatus.OUT_OF_STOCK) {
                p.setStatus(Product.ProductStatus.ACTIVE);
            }
            productRepository.save(p);
        });
        ra.addFlashAttribute("successMsg", "Đã cập nhật tồn kho thành công");
        return "redirect:/admin/inventory";
    }

    /* ═══════════════════════ PRODUCTS ═══════════════════════ */
    @GetMapping("/products")
    public String products(@RequestParam(defaultValue = "0") int page,
                           @RequestParam(required = false) String q,
                           Model model) {
        var products = (q != null && !q.isBlank())
                ? productService.searchProducts(q, page, 15)
                : productService.getActiveProducts(page, 15, "newest");
        model.addAttribute("products", products);
        model.addAttribute("searchQuery", q);
        model.addAttribute("brands", brandRepository.findAll(Sort.by("name")));
        model.addAttribute("categories", categoryRepository.findAll(Sort.by("name")));
        return "admin/products";
    }

    @GetMapping("/products/new")
    public String newProductForm(Model model) {
        model.addAttribute("product", new Product());
        model.addAttribute("brands", brandRepository.findByStatusOrderByNameAsc(true));
        model.addAttribute("categories", categoryRepository.findByStatusOrderByNameAsc(true));
        model.addAttribute("concentrations", Product.Concentration.values());
        model.addAttribute("targetGroups", Product.TargetGroup.values());
        model.addAttribute("sillages", Product.Sillage.values());
        return "admin/product-form";
    }

    @PostMapping("/products/save")
    public String saveProduct(@ModelAttribute Product product,
                              @RequestParam(required = false) Long brandId,
                              @RequestParam(required = false) Long categoryId,
                              RedirectAttributes ra) {
        try {
            if (brandId != null) brandRepository.findById(brandId).ifPresent(product::setBrand);
            if (categoryId != null) categoryRepository.findById(categoryId).ifPresent(product::setCategory);
            if (product.getSlug() == null || product.getSlug().isBlank()) {
                product.setSlug(Brand.toSlug(product.getName()));
            }
            if (product.getSku() == null || product.getSku().isBlank()) {
                product.setSku("PS-" + System.currentTimeMillis());
            }
            productService.save(product);
            ra.addFlashAttribute("successMsg", "Lưu sản phẩm thành công!");
        } catch (Exception e) {
            ra.addFlashAttribute("errorMsg", "Lỗi: " + e.getMessage());
        }
        return "redirect:/admin/products";
    }

    @GetMapping("/products/{id}/edit")
    public String editProduct(@PathVariable Long id, Model model) {
        Product product = productService.findById(id)
                .orElseThrow(() -> new RuntimeException("Sản phẩm không tồn tại"));
        model.addAttribute("product", product);
        model.addAttribute("brands", brandRepository.findByStatusOrderByNameAsc(true));
        model.addAttribute("categories", categoryRepository.findByStatusOrderByNameAsc(true));
        model.addAttribute("concentrations", Product.Concentration.values());
        model.addAttribute("targetGroups", Product.TargetGroup.values());
        model.addAttribute("sillages", Product.Sillage.values());
        model.addAttribute("statuses", Product.ProductStatus.values());
        return "admin/product-form";
    }

    @PostMapping("/products/{id}/delete")
    public String deleteProduct(@PathVariable Long id, RedirectAttributes ra) {
        try {
            productService.delete(id);
            ra.addFlashAttribute("successMsg", "Đã xóa sản phẩm");
        } catch (Exception e) {
            ra.addFlashAttribute("errorMsg", "Không thể xóa: " + e.getMessage());
        }
        return "redirect:/admin/products";
    }

    /* ═══════════════════════ ORDERS ═══════════════════════ */
    @GetMapping("/orders")
    public String orders(@RequestParam(defaultValue = "0") int page,
                         @RequestParam(required = false) String status,
                         @RequestParam(required = false) String q,
                         Model model) {
        Order.OrderStatus statusEnum = null;
        if (status != null && !status.isBlank()) {
            try {
                statusEnum = Order.OrderStatus.valueOf(status);
            } catch (IllegalArgumentException ignored) {}
        }
        String query = (q != null && !q.isBlank()) ? q.trim() : null;
        var orders = orderRepository.searchOrders(statusEnum, query, PageRequest.of(page, 20));
        model.addAttribute("orders", orders);
        model.addAttribute("statuses", Order.OrderStatus.values());
        model.addAttribute("selectedStatus", statusEnum != null ? statusEnum.name() : null);
        model.addAttribute("searchQuery", query);
        model.addAttribute("pendingCount", orderRepository.countByOrderStatus(Order.OrderStatus.PENDING));
        return "admin/orders";
    }

    @GetMapping("/orders/{id}")
    public String orderDetail(@PathVariable Long id, Model model) {
        Order order = orderRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy đơn hàng"));
        model.addAttribute("order", order);
        model.addAttribute("statuses", Order.OrderStatus.values());
        model.addAttribute("trackingHistory", orderService.getTrackingHistory(id));
        return "admin/order-detail";
    }

    @PostMapping("/orders/{id}/status")
    public String updateOrderStatus(@PathVariable Long id,
                                    @RequestParam String status,
                                    @RequestParam(required = false) String shippingCarrier,
                                    @RequestParam(required = false) String trackingCode,
                                    @RequestParam(required = false) String currentLocation,
                                    @RequestParam(required = false) String estimatedDelivery,
                                    @RequestParam(required = false) String trackingNote,
                                    @RequestParam(required = false) String redirectTo,
                                    @AuthenticationPrincipal UserDetails principal,
                                    RedirectAttributes ra) {
        try {
            Order.OrderStatus newStatus = Order.OrderStatus.valueOf(status);
            String adminUser = principal != null ? principal.getUsername() : "admin";
            orderService.updateOrderTracking(id, newStatus, shippingCarrier, trackingCode,
                    currentLocation, estimatedDelivery, trackingNote, adminUser);
            ra.addFlashAttribute("successMsg", "Đã cập nhật trạng thái & vị trí đơn hàng thành công!");
        } catch (Exception e) {
            ra.addFlashAttribute("errorMsg", e.getMessage());
        }
        if ("list".equals(redirectTo)) {
            return "redirect:/admin/orders";
        }
        return "redirect:/admin/orders/" + id;
    }

    /* ═══════════════════════ USERS ═══════════════════════ */
    @GetMapping("/users")
    public String users(@RequestParam(defaultValue = "0") int page,
                        @RequestParam(required = false) String q,
                        Model model) {
        var users = (q != null && !q.isBlank())
                ? userRepository.searchUsers(q, PageRequest.of(page, 20))
                : userRepository.findAll(PageRequest.of(page, 20, Sort.by("createdAt").descending()));
        model.addAttribute("users", users);
        model.addAttribute("searchQuery", q);
        model.addAttribute("roles", roleRepository.findAll());
        return "admin/users";
    }

    @PostMapping("/users/{id}/toggle-status")
    public String toggleUserStatus(@PathVariable Long id, RedirectAttributes ra) {
        userRepository.findById(id).ifPresent(user -> {
            user.setStatus(user.getStatus() == User.UserStatus.ACTIVE
                    ? User.UserStatus.LOCKED : User.UserStatus.ACTIVE);
            userRepository.save(user);
        });
        ra.addFlashAttribute("successMsg", "Đã cập nhật trạng thái người dùng");
        return "redirect:/admin/users";
    }

    @GetMapping("/users/{id}")
    public String userDetail(@PathVariable Long id, Model model) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy người dùng"));
        model.addAttribute("user", user);
        model.addAttribute("orders", orderRepository.findByUserIdOrderByPlacedAtDesc(id));
        model.addAttribute("reviews", reviewRepository.findByUserIdOrderByCreatedAtDesc(id));
        return "admin/user-detail";
    }

    /* ═══════════════════════ BRANDS ═══════════════════════ */
    @GetMapping("/brands")
    public String brands(@RequestParam(required = false) Long editId, Model model) {
        model.addAttribute("brands", brandRepository.findAll(Sort.by("name")));
        Brand brand = (editId != null) ? brandRepository.findById(editId).orElse(new Brand()) : new Brand();
        model.addAttribute("brand", brand);
        return "admin/brands";
    }

    @PostMapping("/brands/save")
    public String saveBrand(@ModelAttribute Brand brand, RedirectAttributes ra) {
        try {
            if (brand.getSlug() == null || brand.getSlug().isBlank())
                brand.setSlug(Brand.toSlug(brand.getName()));
            brandRepository.save(brand);
            ra.addFlashAttribute("successMsg", "Lưu thương hiệu thành công!");
        } catch (Exception e) {
            ra.addFlashAttribute("errorMsg", e.getMessage());
        }
        return "redirect:/admin/brands";
    }

    @PostMapping("/brands/{id}/delete")
    public String deleteBrand(@PathVariable Long id, RedirectAttributes ra) {
        try {
            brandRepository.deleteById(id);
            ra.addFlashAttribute("successMsg", "Đã xóa thương hiệu");
        } catch (Exception e) {
            ra.addFlashAttribute("errorMsg", "Không thể xóa: " + e.getMessage());
        }
        return "redirect:/admin/brands";
    }

    /* ═══════════════════════ CATEGORIES ═══════════════════════ */
    @GetMapping("/categories")
    public String categories(@RequestParam(required = false) Long editId, Model model) {
        model.addAttribute("categories", categoryRepository.findAll(Sort.by("name")));
        Category category = (editId != null) ? categoryRepository.findById(editId).orElse(new Category()) : new Category();
        model.addAttribute("category", category);
        return "admin/categories";
    }

    @PostMapping("/categories/save")
    public String saveCategory(@ModelAttribute Category category, RedirectAttributes ra) {
        try {
            if (category.getSlug() == null || category.getSlug().isBlank())
                category.setSlug(Brand.toSlug(category.getName()));
            categoryRepository.save(category);
            ra.addFlashAttribute("successMsg", "Lưu danh mục thành công!");
        } catch (Exception e) {
            ra.addFlashAttribute("errorMsg", e.getMessage());
        }
        return "redirect:/admin/categories";
    }

    @PostMapping("/categories/{id}/delete")
    public String deleteCategory(@PathVariable Long id, RedirectAttributes ra) {
        try {
            categoryRepository.deleteById(id);
            ra.addFlashAttribute("successMsg", "Đã xóa danh mục");
        } catch (Exception e) {
            ra.addFlashAttribute("errorMsg", "Không thể xóa: " + e.getMessage());
        }
        return "redirect:/admin/categories";
    }

    @PostMapping("/orders/{id}/cancel")
    public String cancelOrderAdmin(@PathVariable Long id,
                                   @RequestParam(required = false) String reason,
                                   @AuthenticationPrincipal UserDetails principal,
                                   RedirectAttributes ra) {
        try {
            String adminUser = principal != null ? principal.getUsername() : "admin";
            orderService.cancelOrderAdmin(id, reason, adminUser);
            ra.addFlashAttribute("successMsg", "Đã hủy đơn hàng và hoàn trả tồn kho");
        } catch (Exception e) {
            ra.addFlashAttribute("errorMsg", e.getMessage());
        }
        return "redirect:/admin/orders/" + id;
    }

    /* ═══════════════════════ REVIEWS ═══════════════════════ */
    @GetMapping("/reviews")
    public String reviews(@RequestParam(defaultValue = "0") int page,
                          @RequestParam(required = false) String status,
                          Model model) {
        if (status != null && !status.isBlank()) {
            try {
                Review.ReviewStatus rs = Review.ReviewStatus.valueOf(status);
                model.addAttribute("reviews", reviewRepository.findByStatusOrderByCreatedAtDesc(rs, PageRequest.of(page, 20)));
            } catch (Exception e) {
                model.addAttribute("reviews", reviewRepository.findAllByOrderByCreatedAtDesc(PageRequest.of(page, 20)));
            }
        } else {
            model.addAttribute("reviews", reviewRepository.findAllByOrderByCreatedAtDesc(PageRequest.of(page, 20)));
        }
        model.addAttribute("selectedStatus", status);
        model.addAttribute("pendingCount", reviewRepository.countByStatus(Review.ReviewStatus.PENDING));
        model.addAttribute("approvedCount", reviewRepository.countByStatus(Review.ReviewStatus.APPROVED));
        model.addAttribute("rejectedCount", reviewRepository.countByStatus(Review.ReviewStatus.REJECTED));
        return "admin/reviews";
    }

    @PostMapping("/reviews/{id}/approve")
    public String approveReview(@PathVariable Long id, RedirectAttributes ra) {
        reviewRepository.findById(id).ifPresent(r -> {
            r.setStatus(Review.ReviewStatus.APPROVED);
            reviewRepository.save(r);
        });
        ra.addFlashAttribute("successMsg", "Đã duyệt đánh giá");
        return "redirect:/admin/reviews";
    }

    @PostMapping("/reviews/{id}/reject")
    public String rejectReview(@PathVariable Long id, RedirectAttributes ra) {
        reviewRepository.findById(id).ifPresent(r -> {
            r.setStatus(Review.ReviewStatus.REJECTED);
            reviewRepository.save(r);
        });
        ra.addFlashAttribute("successMsg", "Đã từ chối đánh giá");
        return "redirect:/admin/reviews";
    }

    @PostMapping("/reviews/{id}/delete")
    public String deleteReview(@PathVariable Long id, RedirectAttributes ra) {
        try {
            reviewRepository.deleteById(id);
            ra.addFlashAttribute("successMsg", "Đã xóa đánh giá");
        } catch (Exception e) {
            ra.addFlashAttribute("errorMsg", "Không thể xóa: " + e.getMessage());
        }
        return "redirect:/admin/reviews";
    }

    /* ═══════════════════════ COUPONS ═══════════════════════ */
    @GetMapping("/coupons")
    public String coupons(@RequestParam(defaultValue = "0") int page, Model model) {
        model.addAttribute("coupons", couponRepository.findAllByOrderByCreatedAtDesc(PageRequest.of(page, 20)));
        model.addAttribute("coupon", new Coupon());
        model.addAttribute("discountTypes", Coupon.DiscountType.values());
        return "admin/coupons";
    }

    @PostMapping("/coupons/save")
    public String saveCoupon(@ModelAttribute Coupon coupon, RedirectAttributes ra) {
        try {
            couponRepository.save(coupon);
            ra.addFlashAttribute("successMsg", "Lưu mã giảm giá thành công!");
        } catch (Exception e) {
            ra.addFlashAttribute("errorMsg", e.getMessage());
        }
        return "redirect:/admin/coupons";
    }

    @GetMapping("/coupons/{id}/edit")
    public String editCoupon(@PathVariable Long id, Model model) {
        model.addAttribute("coupons", couponRepository.findAllByOrderByCreatedAtDesc(PageRequest.of(0, 20)));
        model.addAttribute("coupon", couponRepository.findById(id).orElse(new Coupon()));
        model.addAttribute("discountTypes", Coupon.DiscountType.values());
        return "admin/coupons";
    }

    @PostMapping("/coupons/{id}/delete")
    public String deleteCoupon(@PathVariable Long id, RedirectAttributes ra) {
        couponRepository.deleteById(id);
        ra.addFlashAttribute("successMsg", "Đã xóa mã giảm giá");
        return "redirect:/admin/coupons";
    }
}
