package com.perfumeshop.controller;

import com.perfumeshop.dto.ProductRecommendationDto;
import com.perfumeshop.entity.*;
import com.perfumeshop.repository.BrandRepository;
import com.perfumeshop.repository.CategoryRepository;
import com.perfumeshop.repository.ReviewRepository;
import com.perfumeshop.service.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.math.BigDecimal;
import java.util.List;

@Controller
@RequestMapping("/products")
@RequiredArgsConstructor
public class ProductController {

    private final ProductService productService;
    private final BrandRepository brandRepository;
    private final CategoryRepository categoryRepository;
    private final ReviewRepository reviewRepository;
    private final UserService userService;
    private final RecommendationService recommendationService;
    private final WishlistService wishlistService;
    private final CartService cartService;

    @GetMapping
    public String listProducts(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Long brandId,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String scentFamily,
            @RequestParam(required = false) String targetGroup,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(defaultValue = "newest") String sort,
            @AuthenticationPrincipal UserDetails principal,
            Model model) {

        // Normalize: convert empty strings to null so hasFilters works correctly
        q            = (q           != null && !q.isBlank())           ? q.trim()           : null;
        scentFamily  = (scentFamily != null && !scentFamily.isBlank()) ? scentFamily.trim() : null;
        targetGroup  = (targetGroup != null && !targetGroup.isBlank()) ? targetGroup.trim() : null;

        Page<Product> products;
        boolean hasFilters = (brandId != null || categoryId != null || scentFamily != null
                || targetGroup != null || minPrice != null || maxPrice != null);

        if (q != null) {
            products = productService.searchProducts(q, page, size);
            model.addAttribute("searchQuery", q);
            // Track search behavior
            if (principal != null) {
                try {
                    User user = userService.findByUsername(principal.getUsername());
                    recommendationService.trackEvent(user.getId(), null, null,
                            UserBehaviorEvent.EventType.SEARCH, q);
                } catch (Exception ignored) {}
            }
        } else if (hasFilters) {
            products = productService.filterProducts(brandId, categoryId, scentFamily,
                    targetGroup, minPrice, maxPrice, page, size, sort);
        } else {
            products = productService.getActiveProducts(page, size, sort);
        }

        model.addAttribute("products", products);
        model.addAttribute("brands", brandRepository.findByStatusOrderByNameAsc(true));
        model.addAttribute("categories", categoryRepository.findByStatusOrderByNameAsc(true));
        model.addAttribute("scentFamilies", productService.getDistinctScentFamilies());
        model.addAttribute("selectedBrandId", brandId);
        model.addAttribute("selectedCategoryId", categoryId);
        model.addAttribute("selectedScentFamily", scentFamily);
        model.addAttribute("selectedTargetGroup", targetGroup);
        model.addAttribute("minPrice", minPrice);
        model.addAttribute("maxPrice", maxPrice);
        model.addAttribute("currentSort", sort);
        model.addAttribute("currentPage", page);

        enrichModelWithUser(principal, model);
        return "product/list";
    }

    @GetMapping("/{slug}")
    public String productDetail(@PathVariable String slug,
                                @AuthenticationPrincipal UserDetails principal,
                                Model model) {
        Product product = productService.findBySlug(slug)
                .orElseThrow(() -> new RuntimeException("Sản phẩm không tồn tại"));

        List<Review> reviews = reviewRepository.findByProductIdAndStatusOrderByCreatedAtDesc(
                product.getId(), Review.ReviewStatus.APPROVED);
        Double avgRating = reviewRepository.findAverageRatingByProductId(product.getId());

        // Safe: brand có thể null hoặc không load được do LAZY
        List<Product> related = java.util.Collections.emptyList();
        try {
            if (product.getBrand() != null) {
                related = productService.getRelatedProducts(product.getBrand().getId(), product.getId(), 4);
            }
        } catch (Exception e) {
            // ignore, related products are optional
        }

        model.addAttribute("product", product);
        model.addAttribute("reviews", reviews);
        model.addAttribute("avgRating", avgRating != null ? avgRating : 0.0);
        model.addAttribute("relatedProducts", related);

        if (principal != null) {
            try {
                User user = userService.findByUsername(principal.getUsername());
                // Track view (non-critical, ignore errors)
                try {
                    recommendationService.trackEvent(user.getId(), null, product.getId(),
                            UserBehaviorEvent.EventType.VIEW_PRODUCT, null);
                } catch (Exception ignored) {}
                // Check wishlist
                model.addAttribute("inWishlist", wishlistService.isInWishlist(user.getId(), product.getId()));
                // Get recommendations
                try {
                    List<ProductRecommendationDto> recs = recommendationService.getRecommendations(
                            user.getId(), RecommendationLog.RecommendationSource.PRODUCT_DETAIL, 4);
                    model.addAttribute("recommendations", recs);
                } catch (Exception e) {
                    model.addAttribute("recommendations", java.util.Collections.emptyList());
                }
                model.addAttribute("currentUser", user);
                model.addAttribute("cartCount", cartService.getCartItemCount(user));
                model.addAttribute("hasReviewed", reviewRepository.existsByUserIdAndProductId(user.getId(), product.getId()));
            } catch (Exception e) {
                model.addAttribute("inWishlist", false);
                model.addAttribute("recommendations", java.util.Collections.emptyList());
                model.addAttribute("hasReviewed", false);
            }
        } else {
            model.addAttribute("inWishlist", false);
            model.addAttribute("recommendations", recommendationService.getPopularProducts(4));
            model.addAttribute("hasReviewed", false);
        }

        return "product/detail";
    }

    @PostMapping("/{productId}/review")
    public String submitReview(@PathVariable Long productId,
                               @RequestParam int rating,
                               @RequestParam(required = false) String title,
                               @RequestParam(required = false) String content,
                               @AuthenticationPrincipal UserDetails principal,
                               RedirectAttributes redirectAttributes) {
        if (principal == null) return "redirect:/login";

        try {
            User user = userService.findByUsername(principal.getUsername());
            Product product = productService.findById(productId)
                    .orElseThrow(() -> new RuntimeException("Sản phẩm không tồn tại"));

            if (reviewRepository.existsByUserIdAndProductId(user.getId(), productId)) {
                redirectAttributes.addFlashAttribute("errorMsg", "Bạn đã đánh giá sản phẩm này rồi");
            } else {
                Review review = new Review();
                review.setUser(user);
                review.setProduct(product);
                review.setRating(Math.max(1, Math.min(5, rating)));
                review.setTitle(title);
                review.setContent(content);
                review.setStatus(Review.ReviewStatus.PENDING);
                reviewRepository.save(review);
                redirectAttributes.addFlashAttribute("successMsg", "Đánh giá đã được gửi, chờ kiểm duyệt");
            }
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("errorMsg", "Có lỗi xảy ra: " + e.getMessage());
        }

        return "redirect:/products/" + productService.findById(productId)
                .map(Product::getSlug).orElse("");
    }

    private void enrichModelWithUser(UserDetails principal, Model model) {
        if (principal != null) {
            try {
                User user = userService.findByUsername(principal.getUsername());
                model.addAttribute("currentUser", user);
                model.addAttribute("cartCount", cartService.getCartItemCount(user));
            } catch (Exception ignored) {}
        }
    }

    /* ═══════════════════════ DELETE REVIEW ═══════════════════════ */
    @PostMapping("/{slug}/reviews/{reviewId}/delete")
    public String deleteReview(@PathVariable String slug,
                               @PathVariable Long reviewId,
                               @AuthenticationPrincipal UserDetails principal,
                               RedirectAttributes ra) {
        if (principal == null) {
            return "redirect:/login";
        }
        try {
            Review review = reviewRepository.findById(reviewId).orElse(null);
            if (review == null) {
                ra.addFlashAttribute("errorMsg", "Không tìm thấy đánh giá");
                return "redirect:/products/" + slug;
            }
            boolean isOwner = review.getUser().getUsername().equals(principal.getUsername());
            boolean isAdmin = principal.getAuthorities().stream()
                    .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
            if (!isOwner && !isAdmin) {
                ra.addFlashAttribute("errorMsg", "Bạn không có quyền xóa đánh giá này");
                return "redirect:/products/" + slug;
            }
            reviewRepository.delete(review);
            ra.addFlashAttribute("successMsg", "Đã xóa đánh giá thành công");
        } catch (Exception e) {
            ra.addFlashAttribute("errorMsg", "Có lỗi xảy ra khi xóa đánh giá");
        }
        return "redirect:/products/" + slug;
    }
}
