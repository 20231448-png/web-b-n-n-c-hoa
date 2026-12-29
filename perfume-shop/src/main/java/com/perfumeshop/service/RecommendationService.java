package com.perfumeshop.service;

import com.perfumeshop.dto.ProductRecommendationDto;
import com.perfumeshop.entity.*;
import com.perfumeshop.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Lazy;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class RecommendationService {

    private final UserBehaviorEventRepository behaviorRepo;
    private final ProductRepository productRepo;
    private final RecommendationLogRepository recLogRepo;
    private final UserRepository userRepo;

    // Self-reference để gọi REQUIRES_NEW method (phải dùng @Lazy để tránh circular)
    @Autowired @Lazy
    private RecommendationService self;

    @Value("${recommendation.weight.view:1}")
    private double weightView;
    @Value("${recommendation.weight.search:2}")
    private double weightSearch;
    @Value("${recommendation.weight.wishlist:3}")
    private double weightWishlist;
    @Value("${recommendation.weight.cart:4}")
    private double weightCart;
    @Value("${recommendation.weight.purchase:6}")
    private double weightPurchase;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void trackEvent(Long userId, String sessionKey, Long productId,
                           UserBehaviorEvent.EventType eventType, String searchTerm) {
        try {
            UserBehaviorEvent event = new UserBehaviorEvent();
            if (userId != null) {
                userRepo.findById(userId).ifPresent(event::setUser);
            }
            event.setSessionKey(sessionKey);
            if (productId != null) {
                productRepo.findById(productId).ifPresent(event::setProduct);
            }
            event.setEventType(eventType);
            event.setSearchTerm(searchTerm);
            event.setEventWeight(BigDecimal.valueOf(getWeightForEvent(eventType)));
            behaviorRepo.save(event);
        } catch (Exception e) {
            log.warn("Không thể lưu hành vi người dùng: {}", e.getMessage());
        }
    }

    @Transactional(readOnly = true)
    public List<ProductRecommendationDto> getRecommendations(Long userId, RecommendationLog.RecommendationSource source, int limit) {
        User user = userRepo.findById(userId).orElse(null);
        if (user == null || !user.isPersonalizationEnabled()) {
            return getPopularProducts(limit);
        }

        // Get top scent families
        List<Object[]> scentFamilies = behaviorRepo.findTopScentFamiliesByUser(userId);
        // Get top brands
        List<Object[]> brands = behaviorRepo.findTopBrandsByUser(userId);
        // Get already interacted products
        List<Object[]> topProducts = behaviorRepo.findTopProductScoresByUser(userId);
        Set<Long> interactedIds = topProducts.stream()
                .map(r -> (Long) r[0]).collect(Collectors.toSet());

        // Score all active products
        List<Product> allProducts = productRepo.findByStatus(Product.ProductStatus.ACTIVE, PageRequest.of(0, 200)).getContent();

        Map<Long, Double> scores = new HashMap<>();
        Map<Long, String> reasons = new HashMap<>();

        // Age-based scoring
        int age = user.getAge();
        for (Product p : allProducts) {
            if (interactedIds.contains(p.getId())) continue;
            double score = 0;
            List<String> reasonParts = new ArrayList<>();

            // Scent family preference
            if (p.getScentFamily() != null && !scentFamilies.isEmpty()) {
                for (Object[] sf : scentFamilies) {
                    if (sf[0] != null && sf[0].toString().equalsIgnoreCase(p.getScentFamily())) {
                        double pref = ((Number) sf[1]).doubleValue();
                        score += pref * 2;
                        reasonParts.add("phù hợp với nhóm hương " + p.getScentFamily() + " bạn yêu thích");
                        break;
                    }
                }
            }

            // Brand preference
            for (Object[] br : brands) {
                if (br[0] != null && p.getBrand() != null && ((Long) br[0]).equals(p.getBrand().getId())) {
                    score += ((Number) br[1]).doubleValue() * 1.5;
                    reasonParts.add("bạn thường xem sản phẩm của " + p.getBrand().getName());
                    break;
                }
            }

            // Age-based bonus
            if (age > 0) {
                Integer minAge = p.getMinimumRecommendedAge();
                Integer maxAge = p.getMaximumRecommendedAge();
                if ((minAge == null || age >= minAge) && (maxAge == null || age <= maxAge)) {
                    score += 3;
                    if (minAge != null || maxAge != null) {
                        reasonParts.add("phù hợp với độ tuổi của bạn");
                    }
                }
            }

            // Featured bonus
            if (p.isFeatured()) score += 1;

            if (score > 0) {
                scores.put(p.getId(), score);
                reasons.put(p.getId(), reasonParts.isEmpty() ?
                        "Sản phẩm nổi bật được gợi ý cho bạn" :
                        "Được gợi ý vì " + reasonParts.get(0));
            }
        }

        // Sort and return top results
        List<ProductRecommendationDto> result = scores.entrySet().stream()
                .sorted(Map.Entry.<Long, Double>comparingByValue().reversed())
                .limit(limit)
                .map(e -> {
                    Product p = allProducts.stream().filter(pr -> pr.getId().equals(e.getKey())).findFirst().orElse(null);
                    if (p == null) return null;
                    return ProductRecommendationDto.from(p, reasons.getOrDefault(e.getKey(), ""), e.getValue());
                })
                .filter(Objects::nonNull)
                .collect(Collectors.toList());

        // If not enough, pad with popular
        if (result.size() < limit) {
            List<ProductRecommendationDto> popular = getPopularProducts(limit);
            Set<Long> resultIds = result.stream().map(ProductRecommendationDto::getId).collect(Collectors.toSet());
            for (ProductRecommendationDto p : popular) {
                if (!resultIds.contains(p.getId()) && result.size() < limit) {
                    result.add(p);
                }
            }
        }

        // Log recommendations in a separate NEW transaction (không ảnh hưởng transaction hiện tại)
        try {
            self.saveRecommendationLogs(userId, result, source);
        } catch (Exception e) {
            log.warn("Không thể lưu recommendation log: {}", e.getMessage());
        }

        return result;
    }

    @Transactional(readOnly = true)
    public List<ProductRecommendationDto> getPopularProducts(int limit) {
        List<Product> products = productRepo.findByFeaturedTrueAndStatusOrderByCreatedAtDesc(Product.ProductStatus.ACTIVE);
        if (products.size() < limit) {
            products = productRepo.findByStatus(Product.ProductStatus.ACTIVE, PageRequest.of(0, limit)).getContent();
        }
        return products.stream()
                .limit(limit)
                .map(p -> ProductRecommendationDto.from(p, "Sản phẩm nổi bật", 0))
                .collect(Collectors.toList());
    }

    /**
     * Lưu recommendation logs trong transaction REQUIRES_NEW để không ảnh hưởng đến
     * transaction read-only của caller.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void saveRecommendationLogs(Long userId, List<ProductRecommendationDto> recs,
                                       RecommendationLog.RecommendationSource source) {
        try {
            User user = userRepo.findById(userId).orElse(null);
            if (user == null) return;
            for (ProductRecommendationDto r : recs) {
                RecommendationLog recLog = new RecommendationLog();
                recLog.setUser(user);
                productRepo.findById(r.getId()).ifPresent(recLog::setProduct);
                recLog.setSource(source);
                recLog.setScore(BigDecimal.valueOf(r.getScore()));
                recLog.setReason(r.getReason());
                recLogRepo.save(recLog);
            }
        } catch (Exception e) {
            log.warn("Không thể lưu recommendation log: {}", e.getMessage());
        }
    }

    private double getWeightForEvent(UserBehaviorEvent.EventType type) {
        return switch (type) {
            case VIEW_PRODUCT -> weightView;
            case SEARCH, FILTER -> weightSearch;
            case ADD_TO_WISHLIST -> weightWishlist;
            case ADD_TO_CART -> weightCart;
            case PURCHASE -> weightPurchase;
            default -> 1;
        };
    }
}
