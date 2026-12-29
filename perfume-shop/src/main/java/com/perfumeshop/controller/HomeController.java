package com.perfumeshop.controller;

import com.perfumeshop.dto.ProductRecommendationDto;
import com.perfumeshop.entity.*;
import com.perfumeshop.repository.CategoryRepository;
import com.perfumeshop.repository.BrandRepository;
import com.perfumeshop.service.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;

import java.util.List;

@Controller
@RequiredArgsConstructor
public class HomeController {

    private final ProductService productService;
    private final BrandRepository brandRepository;
    private final CategoryRepository categoryRepository;
    private final UserService userService;
    private final RecommendationService recommendationService;
    private final CartService cartService;

    @GetMapping({"/", "/home"})
    public String home(@AuthenticationPrincipal UserDetails principal, Model model) {
        // Featured products
        model.addAttribute("featuredProducts", productService.getFeaturedProducts());
        model.addAttribute("brands", brandRepository.findByStatusOrderByNameAsc(true));
        model.addAttribute("categories", categoryRepository.findByStatusOrderByNameAsc(true));

        // Personalized recommendations
        if (principal != null) {
            try {
                User user = userService.findByUsername(principal.getUsername());
                List<ProductRecommendationDto> recs = recommendationService.getRecommendations(
                        user.getId(), RecommendationLog.RecommendationSource.HOME, 8);
                model.addAttribute("recommendations", recs);
                model.addAttribute("currentUser", user);
                model.addAttribute("cartCount", cartService.getCartItemCount(user));
            } catch (Exception e) {
                model.addAttribute("recommendations", recommendationService.getPopularProducts(8));
            }
        } else {
            model.addAttribute("recommendations", recommendationService.getPopularProducts(8));
        }

        return "home";
    }

    @GetMapping("/403")
    public String accessDenied() {
        return "error/403";
    }
}
