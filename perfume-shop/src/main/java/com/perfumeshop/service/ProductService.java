package com.perfumeshop.service;

import com.perfumeshop.entity.Product;
import com.perfumeshop.repository.ProductRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class ProductService {

    private final ProductRepository productRepository;

    @Transactional(readOnly = true)
    public Optional<Product> findById(Long id) {
        return productRepository.findById(id);
    }

    @Transactional(readOnly = true)
    public Optional<Product> findBySlug(String slug) {
        return productRepository.findBySlugWithImages(slug);
    }

    @Transactional(readOnly = true)
    public List<Product> getFeaturedProducts() {
        return productRepository.findByFeaturedTrueAndStatusOrderByCreatedAtDesc(Product.ProductStatus.ACTIVE);
    }

    @Transactional(readOnly = true)
    public Page<Product> getActiveProducts(int page, int size, String sortBy) {
        Sort sort = resolveSort(sortBy);
        return productRepository.findByStatus(Product.ProductStatus.ACTIVE, PageRequest.of(page, size, sort));
    }

    @Transactional(readOnly = true)
    public Page<Product> searchProducts(String query, int page, int size) {
        return productRepository.searchProducts(query, PageRequest.of(page, size));
    }

    @Transactional(readOnly = true)
    public Page<Product> filterProducts(Long brandId, Long categoryId, String scentFamily,
                                         String targetGroup, BigDecimal minPrice, BigDecimal maxPrice,
                                         int page, int size, String sortBy) {
        Product.TargetGroup tg = null;
        if (targetGroup != null && !targetGroup.isBlank()) {
            try { tg = Product.TargetGroup.valueOf(targetGroup); } catch (Exception ignored) {}
        }
        Sort sort = resolveSort(sortBy);
        return productRepository.filterProducts(brandId, categoryId, scentFamily, tg,
                minPrice, maxPrice, PageRequest.of(page, size, sort));
    }

    @Transactional(readOnly = true)
    public List<String> getDistinctScentFamilies() {
        return productRepository.findDistinctScentFamilies();
    }

    @Transactional(readOnly = true)
    public List<Product> getRelatedProducts(Long brandId, Long excludeId, int limit) {
        return productRepository.findRelatedByBrand(brandId, excludeId, PageRequest.of(0, limit));
    }

    @Transactional
    public Product save(Product product) {
        return productRepository.save(product);
    }

    @Transactional
    public void delete(Long id) {
        productRepository.deleteById(id);
    }

    @Transactional(readOnly = true)
    public long countActive() {
        return productRepository.countByStatus(Product.ProductStatus.ACTIVE);
    }

    private Sort resolveSort(String sortBy) {
        if (sortBy == null) return Sort.by("createdAt").descending();
        return switch (sortBy) {
            case "price_asc"  -> Sort.by("price").ascending();
            case "price_desc" -> Sort.by("price").descending();
            case "name_asc"   -> Sort.by("name").ascending();
            case "newest"     -> Sort.by("createdAt").descending();
            default           -> Sort.by("featured").descending().and(Sort.by("createdAt").descending());
        };
    }
}
