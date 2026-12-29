package com.perfumeshop.service;

import com.perfumeshop.entity.Cart;
import com.perfumeshop.entity.CartItem;
import com.perfumeshop.entity.Product;
import com.perfumeshop.entity.User;
import com.perfumeshop.repository.CartItemRepository;
import com.perfumeshop.repository.CartRepository;
import com.perfumeshop.repository.ProductRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Slf4j
public class CartService {

    private final CartRepository cartRepository;
    private final CartItemRepository cartItemRepository;
    private final ProductRepository productRepository;

    @Transactional
    public Cart getOrCreateCart(User user) {
        return cartRepository.findByUser(user).orElseGet(() -> {
            Cart cart = new Cart();
            cart.setUser(user);
            return cartRepository.save(cart);
        });
    }

    @Transactional(readOnly = true)
    public Optional<Cart> findByUser(User user) {
        return cartRepository.findByUser(user);
    }

    @Transactional
    public Cart addItem(User user, Long productId, int quantity) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new RuntimeException("Sản phẩm không tồn tại"));

        if (!product.isInStock()) {
            throw new RuntimeException("Sản phẩm hiện đã hết hàng");
        }
        if (quantity <= 0) {
            throw new IllegalArgumentException("Số lượng phải lớn hơn 0");
        }

        Cart cart = getOrCreateCart(user);

        Optional<CartItem> existing = cartItemRepository.findByCartIdAndProductId(cart.getId(), productId);
        if (existing.isPresent()) {
            CartItem item = existing.get();
            int newQty = item.getQuantity() + quantity;
            if (newQty > product.getStockQuantity()) {
                throw new RuntimeException("Chỉ còn " + product.getStockQuantity() + " sản phẩm trong kho");
            }
            item.setQuantity(newQty);
            cartItemRepository.save(item);
        } else {
            if (quantity > product.getStockQuantity()) {
                throw new RuntimeException("Chỉ còn " + product.getStockQuantity() + " sản phẩm trong kho");
            }
            CartItem item = new CartItem();
            item.setCart(cart);
            item.setProduct(product);
            item.setQuantity(quantity);
            cart.getItems().add(item);
        }

        return cartRepository.save(cart);
    }

    @Transactional
    public Cart updateItemQuantity(User user, Long cartItemId, int quantity) {
        Cart cart = getOrCreateCart(user);
        CartItem item = cartItemRepository.findById(cartItemId)
                .orElseThrow(() -> new RuntimeException("Mục giỏ hàng không tồn tại"));

        if (!item.getCart().getId().equals(cart.getId())) {
            throw new RuntimeException("Không có quyền sửa giỏ hàng này");
        }

        if (quantity <= 0) {
            cartItemRepository.delete(item);
            cart.getItems().remove(item);
        } else {
            if (quantity > item.getProduct().getStockQuantity()) {
                throw new RuntimeException("Chỉ còn " + item.getProduct().getStockQuantity() + " sản phẩm");
            }
            item.setQuantity(quantity);
            cartItemRepository.save(item);
        }
        return cartRepository.save(cart);
    }

    @Transactional
    public void removeItem(User user, Long cartItemId) {
        Cart cart = getOrCreateCart(user);
        CartItem item = cartItemRepository.findById(cartItemId)
                .orElseThrow(() -> new RuntimeException("Mục giỏ hàng không tồn tại"));
        if (!item.getCart().getId().equals(cart.getId())) {
            throw new RuntimeException("Không có quyền xóa mục này");
        }
        cartItemRepository.delete(item);
        cart.getItems().remove(item);
        cartRepository.save(cart);
    }

    @Transactional
    public void clearCart(User user) {
        cartRepository.findByUser(user).ifPresent(cart -> {
            cartItemRepository.deleteByCartId(cart.getId());
            cart.getItems().clear();
            cartRepository.save(cart);
        });
    }

    public BigDecimal calculateSubtotal(Cart cart) {
        return cart.getItems().stream()
                .map(item -> item.getProduct().getEffectivePrice()
                        .multiply(BigDecimal.valueOf(item.getQuantity())))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    @Transactional(readOnly = true)
    public int getCartItemCount(User user) {
        try {
            return cartRepository.sumItemQuantityByUserId(user.getId());
        } catch (Exception e) {
            return 0;
        }
    }
}
