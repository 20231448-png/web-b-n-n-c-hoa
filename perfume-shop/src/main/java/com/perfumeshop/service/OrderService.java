package com.perfumeshop.service;

import com.perfumeshop.entity.*;
import com.perfumeshop.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class OrderService {

    private final OrderRepository orderRepository;
    private final OrderTrackingRepository orderTrackingRepository;
    private final CartRepository cartRepository;
    private final CartItemRepository cartItemRepository;
    private final ProductRepository productRepository;
    private final CouponRepository couponRepository;
    private final AddressRepository addressRepository;

    @Transactional
    public Order placeOrder(User user, Long addressId, String couponCode,
                            String recipientName, String recipientPhone,
                            String shippingAddress, String customerNote) {

        // Load cart
        Cart cart = cartRepository.findByUser(user)
                .orElseThrow(() -> new RuntimeException("Giỏ hàng trống"));
        if (cart.getItems().isEmpty()) {
            throw new RuntimeException("Giỏ hàng trống, không thể đặt hàng");
        }

        // Load address (optional)
        Address address = null;
        if (addressId != null) {
            address = addressRepository.findById(addressId).orElse(null);
        }

        // Calculate subtotal from DB prices (never trust browser)
        BigDecimal subtotal = BigDecimal.ZERO;
        List<OrderItem> orderItems = new ArrayList<>();

        for (CartItem ci : cart.getItems()) {
            Product product = productRepository.findById(ci.getProduct().getId())
                    .orElseThrow(() -> new RuntimeException("Sản phẩm không còn tồn tại: " + ci.getProduct().getName()));

            if (product.getStockQuantity() < ci.getQuantity()) {
                throw new RuntimeException("Sản phẩm \"" + product.getName() + "\" không đủ số lượng. Còn " + product.getStockQuantity());
            }

            BigDecimal unitPrice = product.getEffectivePrice();
            BigDecimal lineTotal = unitPrice.multiply(BigDecimal.valueOf(ci.getQuantity()));
            subtotal = subtotal.add(lineTotal);

            OrderItem oi = new OrderItem();
            oi.setProduct(product);
            oi.setProductName(product.getName());
            oi.setSku(product.getSku());
            oi.setUnitPrice(unitPrice);
            oi.setQuantity(ci.getQuantity());
            oi.setLineTotal(lineTotal);
            orderItems.add(oi);
        }

        // Coupon discount
        BigDecimal discountAmount = BigDecimal.ZERO;
        Coupon coupon = null;
        if (couponCode != null && !couponCode.isBlank()) {
            Optional<Coupon> couponOpt = couponRepository.findByCodeIgnoreCase(couponCode.trim());
            if (couponOpt.isPresent() && couponOpt.get().isValid()) {
                coupon = couponOpt.get();
                if (subtotal.compareTo(coupon.getMinimumOrderValue()) >= 0) {
                    discountAmount = coupon.calculateDiscount(subtotal);
                }
            }
        }

        BigDecimal shippingFee = calculateShippingFee(subtotal);
        BigDecimal totalAmount = subtotal.subtract(discountAmount).add(shippingFee);
        if (totalAmount.compareTo(BigDecimal.ZERO) < 0) totalAmount = BigDecimal.ZERO;

        // Build shipping address string
        String fullShippingAddress = shippingAddress;
        if (address != null) {
            fullShippingAddress = address.getFullAddress();
        }

        // Create order
        Order order = new Order();
        order.setOrderCode("ORD-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        order.setUser(user);
        order.setAddress(address);
        order.setCoupon(coupon);
        order.setRecipientName(recipientName != null ? recipientName : user.getFullName());
        order.setRecipientPhone(recipientPhone != null ? recipientPhone : user.getPhone());
        order.setShippingAddress(fullShippingAddress != null ? fullShippingAddress : "");
        order.setSubtotal(subtotal);
        order.setDiscountAmount(discountAmount);
        order.setShippingFee(shippingFee);
        order.setTotalAmount(totalAmount);
        order.setPaymentMethod(Order.PaymentMethod.COD);
        order.setOrderStatus(Order.OrderStatus.PENDING);
        order.setCustomerNote(customerNote);
        order.setCurrentLocation("Cửa hàng Perfume House (Chờ tiếp nhận)");
        order.setTrackingNote("Đơn hàng mới được tạo, đang chờ cửa hàng xác nhận.");

        // Set order reference in items
        for (OrderItem oi : orderItems) {
            oi.setOrder(order);
        }
        order.setItems(orderItems);

        Order saved = orderRepository.save(order);

        // Record initial tracking event
        OrderTracking initTracking = new OrderTracking();
        initTracking.setOrder(saved);
        initTracking.setStatus(Order.OrderStatus.PENDING);
        initTracking.setLocation("Cửa hàng Perfume House");
        initTracking.setDescription("Đơn hàng đã được đặt thành công và đang chờ xác nhận.");
        initTracking.setUpdatedBy(user.getUsername());
        orderTrackingRepository.save(initTracking);

        // Deduct stock
        for (CartItem ci : cart.getItems()) {
            Product product = productRepository.findById(ci.getProduct().getId()).orElseThrow();
            product.setStockQuantity(product.getStockQuantity() - ci.getQuantity());
            if (product.getStockQuantity() == 0) {
                product.setStatus(Product.ProductStatus.OUT_OF_STOCK);
            }
            productRepository.save(product);
        }

        // Increment coupon usage
        if (coupon != null) {
            coupon.setUsedCount(coupon.getUsedCount() + 1);
            couponRepository.save(coupon);
        }

        // Clear cart
        cartItemRepository.deleteByCartId(cart.getId());
        cart.getItems().clear();
        cartRepository.save(cart);

        log.info("Đơn hàng {} đã được tạo thành công cho user {}", saved.getOrderCode(), user.getUsername());
        return saved;
    }

    @Transactional
    public Order createOrderFromChatbot(User user,
                                        Product product,
                                        int quantity,
                                        String recipientName,
                                        String recipientPhone,
                                        String shippingAddress,
                                        String customerNote) {
        if (user == null) {
            throw new RuntimeException("Vui lòng đăng nhập để đặt hàng.");
        }
        if (product == null || product.getStatus() != Product.ProductStatus.ACTIVE || product.getStockQuantity() < quantity) {
            throw new RuntimeException("Sản phẩm hiện không đủ số lượng tồn kho.");
        }

        BigDecimal unitPrice = product.getEffectivePrice();
        BigDecimal subtotal = unitPrice.multiply(BigDecimal.valueOf(quantity));
        BigDecimal shippingFee = calculateShippingFee(subtotal);
        BigDecimal totalAmount = subtotal.add(shippingFee);

        Order order = new Order();
        order.setOrderCode("ORD-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        order.setUser(user);
        order.setRecipientName(recipientName);
        order.setRecipientPhone(recipientPhone);
        order.setShippingAddress(shippingAddress);
        order.setSubtotal(subtotal);
        order.setDiscountAmount(BigDecimal.ZERO);
        order.setShippingFee(shippingFee);
        order.setTotalAmount(totalAmount);
        order.setPaymentMethod(Order.PaymentMethod.COD);
        order.setOrderStatus(Order.OrderStatus.PENDING);

        String note = (customerNote != null && !customerNote.isBlank())
                ? "[AI Chatbot] " + customerNote.trim()
                : "[AI Chatbot] Đơn hàng đặt qua trợ lý AI.";
        order.setCustomerNote(note);
        order.setCurrentLocation("Cửa hàng Perfume House (Chờ tiếp nhận)");
        order.setTrackingNote("Đơn hàng được tạo từ yêu cầu mua qua AI Chatbot, đang chờ cửa hàng xác nhận.");

        OrderItem oi = new OrderItem();
        oi.setOrder(order);
        oi.setProduct(product);
        oi.setProductName(product.getName());
        oi.setSku(product.getSku());
        oi.setUnitPrice(unitPrice);
        oi.setQuantity(quantity);
        oi.setLineTotal(subtotal);

        List<OrderItem> orderItems = new ArrayList<>();
        orderItems.add(oi);
        order.setItems(orderItems);

        Order saved = orderRepository.save(order);

        recordTracking(
                saved,
                Order.OrderStatus.PENDING,
                "Cửa hàng Perfume House",
                "Đơn hàng đã được tạo tự động từ yêu cầu mua qua AI Chatbot và đang chờ xác nhận.",
                user.getUsername()
        );

        product.setStockQuantity(product.getStockQuantity() - quantity);
        if (product.getStockQuantity() == 0) {
            product.setStatus(Product.ProductStatus.OUT_OF_STOCK);
        }
        productRepository.save(product);

        log.info("Đơn hàng chatbot {} đã được tạo cho user {}", saved.getOrderCode(), user.getUsername());
        return saved;
    }

    @Transactional
    public Order cancelOrder(Long orderId, User user) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy đơn hàng"));

        if (!order.getUser().getId().equals(user.getId())) {
            throw new RuntimeException("Không có quyền hủy đơn hàng này");
        }

        if (order.getOrderStatus() != Order.OrderStatus.PENDING &&
            order.getOrderStatus() != Order.OrderStatus.CONFIRMED) {
            throw new RuntimeException("Không thể hủy đơn hàng ở trạng thái: " + order.getOrderStatus().getLabel());
        }

        order.setOrderStatus(Order.OrderStatus.CANCELLED);
        order.setCurrentLocation("Đơn hàng đã bị hủy bởi khách hàng");
        order.setTrackingNote("Khách hàng đã yêu cầu hủy đơn hàng.");

        // Restore stock
        restoreOrderStock(order);

        Order saved = orderRepository.save(order);
        recordTracking(saved, Order.OrderStatus.CANCELLED, "Đơn hàng đã bị hủy", "Khách hàng đã hủy đơn hàng.", user.getUsername());
        return saved;
    }

    @Transactional
    public Order cancelOrderAdmin(Long orderId, String reason, String updatedBy) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy đơn hàng"));

        if (order.getOrderStatus() != Order.OrderStatus.PENDING &&
            order.getOrderStatus() != Order.OrderStatus.CONFIRMED &&
            order.getOrderStatus() != Order.OrderStatus.PROCESSING) {
            throw new RuntimeException("Không thể hủy đơn hàng ở trạng thái: " + order.getOrderStatus().getLabel());
        }

        order.setOrderStatus(Order.OrderStatus.CANCELLED);
        String note = (reason != null && !reason.isBlank()) ? reason.trim() : "Quản trị viên đã hủy đơn hàng.";
        order.setCurrentLocation("Đơn hàng đã hủy");
        order.setTrackingNote(note);

        restoreOrderStock(order);

        Order saved = orderRepository.save(order);
        recordTracking(saved, Order.OrderStatus.CANCELLED, "Hệ thống Perfume House", note, updatedBy);
        return saved;
    }

    private void restoreOrderStock(Order order) {
        for (OrderItem oi : order.getItems()) {
            if (oi.getProduct() != null) {
                Product product = productRepository.findById(oi.getProduct().getId()).orElse(null);
                if (product != null) {
                    product.setStockQuantity(product.getStockQuantity() + oi.getQuantity());
                    if (product.getStatus() == Product.ProductStatus.OUT_OF_STOCK && product.getStockQuantity() > 0) {
                        product.setStatus(Product.ProductStatus.ACTIVE);
                    }
                    productRepository.save(product);
                }
            }
        }
    }

    private void recordTracking(Order order, Order.OrderStatus status, String location, String description, String updatedBy) {
        OrderTracking tracking = new OrderTracking();
        tracking.setOrder(order);
        tracking.setStatus(status);
        tracking.setLocation(location);
        tracking.setDescription(description);
        tracking.setUpdatedBy(updatedBy != null ? updatedBy : "admin");
        orderTrackingRepository.save(tracking);
    }

    @Transactional(readOnly = true)
    public List<OrderTracking> getTrackingHistory(Long orderId) {
        return orderTrackingRepository.findByOrderIdOrderByCreatedAtDesc(orderId);
    }

    @Transactional(readOnly = true)
    public Optional<Order> findById(Long id) {
        return orderRepository.findById(id);
    }

    @Transactional(readOnly = true)
    public List<Order> getOrdersByUser(User user) {
        return orderRepository.findByUserOrderByPlacedAtDesc(user);
    }

    @Transactional(readOnly = true)
    public Page<Order> getAllOrders(int page, int size) {
        return orderRepository.findAllByOrderByPlacedAtDesc(PageRequest.of(page, size));
    }

    @Transactional
    public Order updateStatus(Long orderId, Order.OrderStatus newStatus) {
        return updateOrderTracking(orderId, newStatus, null, null, null, null, null, "admin");
    }

    @Transactional
    public Order updateOrderTracking(Long orderId,
                                     Order.OrderStatus newStatus,
                                     String shippingCarrier,
                                     String trackingCode,
                                     String currentLocation,
                                     String estimatedDelivery,
                                     String trackingNote,
                                     String updatedBy) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy đơn hàng"));

        if (newStatus != null) {
            order.setOrderStatus(newStatus);
        }
        if (shippingCarrier != null && !shippingCarrier.isBlank()) {
            order.setShippingCarrier(shippingCarrier.trim());
        }
        if (trackingCode != null && !trackingCode.isBlank()) {
            order.setTrackingCode(trackingCode.trim());
        }
        if (estimatedDelivery != null && !estimatedDelivery.isBlank()) {
            order.setEstimatedDelivery(estimatedDelivery.trim());
        }

        Order.OrderStatus effectiveStatus = order.getOrderStatus();
        String effectiveLocation = (currentLocation != null && !currentLocation.isBlank())
                ? currentLocation.trim()
                : defaultLocationForStatus(effectiveStatus, order.getCurrentLocation());
        String effectiveNote = (trackingNote != null && !trackingNote.isBlank())
                ? trackingNote.trim()
                : defaultNoteForStatus(effectiveStatus);

        order.setCurrentLocation(effectiveLocation);
        order.setTrackingNote(effectiveNote);

        Order saved = orderRepository.save(order);
        recordTracking(saved, effectiveStatus, effectiveLocation, effectiveNote, updatedBy);
        return saved;
    }

    private String defaultLocationForStatus(Order.OrderStatus status, String existing) {
        return switch (status) {
            case PENDING -> "Cửa hàng Perfume House (Chờ xác nhận)";
            case CONFIRMED -> "Kho Perfume House TP.HCM (Đã xác nhận đơn)";
            case PROCESSING -> "Kho đóng gói Perfume House";
            case SHIPPING -> (existing != null && !existing.isBlank()) ? existing : "Đang vận chuyển đến địa chỉ khách hàng";
            case COMPLETED -> "Đã giao hàng thành công tại địa chỉ người nhận";
            case CANCELLED -> "Đơn hàng đã hủy";
            case RETURNED -> "Đã hoàn trả về kho Perfume House";
        };
    }

    private String defaultNoteForStatus(Order.OrderStatus status) {
        return switch (status) {
            case PENDING -> "Đơn hàng đang chờ xác nhận.";
            case CONFIRMED -> "Quản trị viên đã xác nhận đơn hàng.";
            case PROCESSING -> "Đơn hàng đang được kiểm tra và đóng gói cẩn thận.";
            case SHIPPING -> "Đơn hàng đã bàn giao cho đơn vị vận chuyển và đang trên đường giao.";
            case COMPLETED -> "Đơn hàng đã được giao thành công đến tay khách hàng.";
            case CANCELLED -> "Đơn hàng đã bị hủy.";
            case RETURNED -> "Đơn hàng đã được xử lý trả hàng.";
        };
    }

    private BigDecimal calculateShippingFee(BigDecimal subtotal) {
        // Free shipping over 500,000 VND
        if (subtotal.compareTo(BigDecimal.valueOf(500000)) >= 0) {
            return BigDecimal.ZERO;
        }
        return BigDecimal.valueOf(30000);
    }
}
