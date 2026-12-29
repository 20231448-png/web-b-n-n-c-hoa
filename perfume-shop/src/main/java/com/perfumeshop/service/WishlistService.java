package com.perfumeshop.service;

import com.perfumeshop.entity.*;
import com.perfumeshop.repository.WishlistItemRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class WishlistService {

    private final WishlistItemRepository wishlistItemRepository;

    @Transactional(readOnly = true)
    public List<WishlistItem> getWishlist(Long userId) {
        return wishlistItemRepository.findByUserIdOrderByCreatedAtDesc(userId);
    }

    @Transactional(readOnly = true)
    public boolean isInWishlist(Long userId, Long productId) {
        return wishlistItemRepository.existsByUserIdAndProductId(userId, productId);
    }

    @Transactional
    public boolean toggleWishlist(User user, Product product) {
        if (wishlistItemRepository.existsByUserIdAndProductId(user.getId(), product.getId())) {
            wishlistItemRepository.deleteByUserIdAndProductId(user.getId(), product.getId());
            return false; // removed
        } else {
            WishlistItem item = new WishlistItem();
            item.setUser(user);
            item.setProduct(product);
            wishlistItemRepository.save(item);
            return true; // added
        }
    }

    @Transactional
    public void removeFromWishlist(Long userId, Long productId) {
        wishlistItemRepository.deleteByUserIdAndProductId(userId, productId);
    }

    public long countWishlist(Long userId) {
        return wishlistItemRepository.countByUserId(userId);
    }
}
