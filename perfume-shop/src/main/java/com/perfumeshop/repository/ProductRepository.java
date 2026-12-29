package com.perfumeshop.repository;

import com.perfumeshop.entity.Product;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

@Repository
public interface ProductRepository extends JpaRepository<Product, Long> {

    Optional<Product> findBySlug(String slug);

    @Query("SELECT DISTINCT p FROM Product p " +
           "LEFT JOIN FETCH p.brand " +
           "LEFT JOIN FETCH p.category " +
           "LEFT JOIN FETCH p.images " +
           "WHERE p.slug = :slug")
    Optional<Product> findBySlugWithImages(@Param("slug") String slug);

    List<Product> findByFeaturedTrueAndStatusOrderByCreatedAtDesc(Product.ProductStatus status);

    Page<Product> findByStatus(Product.ProductStatus status, Pageable pageable);

    @Query("SELECT p FROM Product p " +
           "LEFT JOIN FETCH p.brand " +
           "LEFT JOIN FETCH p.category " +
           "WHERE p.status = 'ACTIVE' AND " +
           "(LOWER(p.name) LIKE LOWER(CONCAT('%', :q, '%')) OR " +
           " LOWER(p.description) LIKE LOWER(CONCAT('%', :q, '%')) OR " +
           " LOWER(p.scentFamily) LIKE LOWER(CONCAT('%', :q, '%')))")
    Page<Product> searchProducts(@Param("q") String query, Pageable pageable);

    @Query("SELECT p FROM Product p WHERE p.status = 'ACTIVE' " +
           "AND (:brandId IS NULL OR p.brand.id = :brandId) " +
           "AND (:categoryId IS NULL OR p.category.id = :categoryId) " +
           "AND (:scentFamily IS NULL OR LOWER(p.scentFamily) = LOWER(:scentFamily)) " +
           "AND (:targetGroup IS NULL OR p.targetGroup = :targetGroup) " +
           "AND (:minPrice IS NULL OR p.price >= :minPrice) " +
           "AND (:maxPrice IS NULL OR p.price <= :maxPrice)")
    Page<Product> filterProducts(
            @Param("brandId") Long brandId,
            @Param("categoryId") Long categoryId,
            @Param("scentFamily") String scentFamily,
            @Param("targetGroup") Product.TargetGroup targetGroup,
            @Param("minPrice") BigDecimal minPrice,
            @Param("maxPrice") BigDecimal maxPrice,
            Pageable pageable);

    @Query("SELECT DISTINCT p.scentFamily FROM Product p WHERE p.scentFamily IS NOT NULL AND p.status = 'ACTIVE' ORDER BY p.scentFamily")
    List<String> findDistinctScentFamilies();

    @Query("SELECT p FROM Product p WHERE p.status = 'ACTIVE' " +
           "AND (:ageMin IS NULL OR p.minimumRecommendedAge IS NULL OR p.minimumRecommendedAge <= :age) " +
           "AND (:ageMax IS NULL OR p.maximumRecommendedAge IS NULL OR p.maximumRecommendedAge >= :age) " +
           "ORDER BY p.featured DESC, p.createdAt DESC")
    List<Product> findByAgeGroup(@Param("age") int age, @Param("ageMin") Integer ageMin, @Param("ageMax") Integer ageMax, Pageable pageable);

    @Query("SELECT p FROM Product p WHERE p.brand.id = :brandId AND p.status = 'ACTIVE' AND p.id != :excludeId ORDER BY p.createdAt DESC")
    List<Product> findRelatedByBrand(@Param("brandId") Long brandId, @Param("excludeId") Long excludeId, Pageable pageable);

    long countByStatus(Product.ProductStatus status);

    // Inventory management
    List<Product> findByStockQuantityLessThanAndStatusOrderByStockQuantityAsc(int qty, Product.ProductStatus status);

    List<Product> findByStatusOrderByStockQuantityAsc(Product.ProductStatus status);

    @Query(value = "SELECT p.id, p.name, p.image_url, SUM(oi.quantity) as total_sold " +
                   "FROM products p JOIN order_items oi ON p.id = oi.product_id " +
                   "JOIN orders o ON oi.order_id = o.id " +
                   "WHERE o.order_status = 'COMPLETED' " +
                   "GROUP BY p.id, p.name, p.image_url ORDER BY total_sold DESC LIMIT 5",
           nativeQuery = true)
    List<Object[]> findTopSellingProducts();
}
