package com.laundryflow.service;

import com.laundryflow.dto.OrderRequest;
import com.laundryflow.entity.*;
import com.laundryflow.repository.CustomerRepository;
import com.laundryflow.repository.OrderRepository;
import com.laundryflow.repository.ShopRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
public class OrderService {
    
    @Autowired
    private OrderRepository orderRepository;
    
    @Autowired
    private CustomerRepository customerRepository;
    
    @Autowired
    private ShopRepository shopRepository;

    @Autowired
    private NotificationService notificationService;
    
    /**
     * Resolves a customer by either Long ID or frontendId string.
     * If the identifier is numeric, treats it as Long ID.
     * Otherwise, treats it as frontendId.
     */
    private Customer resolveCustomer(String identifier) {
        try {
            // Try to parse as Long ID
            Long id = Long.parseLong(identifier);
            return customerRepository.findById(id)
                    .orElseThrow(() -> new RuntimeException("Customer not found"));
        } catch (NumberFormatException e) {
            // If not numeric, treat as frontendId
            return customerRepository.findByFrontendId(identifier)
                    .orElseThrow(() -> new RuntimeException("Customer not found"));
        }
    }
    
    /**
     * Resolves a shop by either Long ID or frontendId string.
     * If the identifier is numeric, treats it as Long ID.
     * Otherwise, treats it as frontendId.
     */
    private Shop resolveShop(String identifier) {
        try {
            // Try to parse as Long ID
            Long id = Long.parseLong(identifier);
            return shopRepository.findById(id).orElse(null);
        } catch (NumberFormatException e) {
            // If not numeric, treat as frontendId
            return shopRepository.findByFrontendId(identifier).orElse(null);
        }
    }
    
    @Transactional
    public Order createOrder(OrderRequest request) {
        Customer customer = resolveCustomer(request.getCustomerId());
        
        Order order = new Order();
        order.setCustomer(customer);
        order.setCustomerName(request.getCustomerName());
        order.setCustomerEmail(request.getCustomerEmail());
        order.setCity(request.getCity());
        order.setTotalAmount(request.getTotalAmount());
        order.setDeliveryAddress(request.getDeliveryAddress());
        order.setPhoneNumber(request.getPhoneNumber());
        order.setSpecialInstructions(request.getSpecialInstructions());
        
        if (request.getShopOwnerId() != null && !request.getShopOwnerId().isEmpty()) {
            Shop shop = resolveShop(request.getShopOwnerId());
            if (shop != null) {
                order.setShop(shop);
                order.setShopOwnerId(shop.getId().toString());
                order.setShopOwnerName(request.getShopOwnerName());
            }
        }
        
        if (request.getStatus() != null) {
            try {
                order.setStatus(Order.OrderStatus.valueOf(request.getStatus().toUpperCase()));
            } catch (IllegalArgumentException e) {
                order.setStatus(Order.OrderStatus.PENDING);
            }
        }
        
        order.setEstimatedDelivery(LocalDateTime.now().plusDays(2));
        
        // Create order items
        List<OrderItem> items = new ArrayList<>();
        if (request.getItems() != null) {
            for (OrderRequest.OrderItemRequest itemRequest : request.getItems()) {
                OrderItem item = new OrderItem();
                item.setOrder(order);
                item.setType(itemRequest.getType());
                item.setQuantity(itemRequest.getQuantity());
                
                // Persist photos as-is (data URLs, base64, or URLs)
                List<String> photos = itemRequest.getPhotos() != null ? new ArrayList<>(itemRequest.getPhotos()) : new ArrayList<>();
                item.setPhotos(photos);
                
                item.setServices(itemRequest.getServices() != null ? itemRequest.getServices() : new ArrayList<>());
                item.setBasePrice(itemRequest.getBasePrice());
                item.setServicePrice(itemRequest.getServicePrice() != null ? itemRequest.getServicePrice() : 0.0);
                item.setTotalPrice(itemRequest.getTotalPrice());
                // If order status is LOST, set item status to LOST as well
                if (order.getStatus() == Order.OrderStatus.LOST) {
                    item.setStatus(Order.OrderStatus.LOST);
                } else {
                    item.setStatus(Order.OrderStatus.PENDING); // Default status for new items
                }
                items.add(item);
            }
        }
        order.setItems(items);
        
        Order savedOrder = orderRepository.save(order);

        notificationService.createForCustomer(
            savedOrder.getCustomer(),
            savedOrder,
            "Order Created",
            "Your order #" + savedOrder.getOrderId() + " has been placed successfully.",
            "order-created"
        );

        if (savedOrder.getShop() != null) {
            notificationService.createForShop(
                savedOrder.getShop(),
                savedOrder,
                "New Order Received",
                "New order #" + savedOrder.getOrderId() + " has been placed.",
                "order-created"
            );
        }

        return savedOrder;
    }
    
    public Order getOrderById(Long id) {
        return orderRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Order not found"));
    }
    
    public Order getOrderByIdentifier(String identifier) {
        try {
            // Try to parse as Long ID
            Long id = Long.parseLong(identifier);
            return getOrderById(id);
        } catch (NumberFormatException e) {
            // If not numeric, it might be an orderId string
            return getOrderByOrderId(identifier);
        }
    }
    
    public Order getOrderByOrderId(String orderId) {
        return orderRepository.findByOrderId(orderId)
                .orElseThrow(() -> new RuntimeException("Order not found"));
    }
    
    public List<Order> getOrdersByCustomerId(Long customerId) {
        return orderRepository.findByCustomerId(customerId);
    }
    
    public List<Order> getOrdersByCustomerIdentifier(String identifier) {
        Customer customer = resolveCustomer(identifier);
        return orderRepository.findByCustomerId(customer.getId());
    }
    
    public List<Order> getOrdersByShopId(Long shopId) {
        return orderRepository.findByShopId(shopId);
    }
    
    public List<Order> getOrdersByShopIdentifier(String identifier) {
        Shop shop = resolveShop(identifier);
        if (shop == null) {
            return new ArrayList<>();
        }
        return orderRepository.findByShopId(shop.getId());
    }

    public List<Order> getOrdersByShopIdentifierAndRange(String identifier, LocalDateTime from, LocalDateTime to) {
        Shop shop = resolveShop(identifier);
        if (shop == null) {
            return new ArrayList<>();
        }
        return orderRepository.findByShopIdAndCreatedAtBetween(shop.getId(), from, to);
    }
    
    public List<Order> getAllOrders() {
        return orderRepository.findAll();
    }
    
    @Transactional
    public Order updateOrderStatus(Long orderId, String status) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new RuntimeException("Order not found"));
        
        try {
            order.setStatus(Order.OrderStatus.valueOf(status.toUpperCase()));
        } catch (IllegalArgumentException e) {
            throw new RuntimeException("Invalid status: " + status);
        }
        
        Order savedOrder = orderRepository.save(order);
        notificationService.createForCustomer(
            savedOrder.getCustomer(),
            savedOrder,
            "Order Status Updated",
            "Your order #" + savedOrder.getOrderId() + " is now " + savedOrder.getStatus().toString().toLowerCase() + ".",
            "order-status"
        );
        return savedOrder;
    }
    
    @Transactional
    public Order updateOrderStatusByIdentifier(String identifier, String status) {
        Order order = getOrderByIdentifier(identifier);
        
        try {
            order.setStatus(Order.OrderStatus.valueOf(status.toUpperCase()));
        } catch (IllegalArgumentException e) {
            throw new RuntimeException("Invalid status: " + status);
        }
        
        Order savedOrder = orderRepository.save(order);
        notificationService.createForCustomer(
            savedOrder.getCustomer(),
            savedOrder,
            "Order Status Updated",
            "Your order #" + savedOrder.getOrderId() + " is now " + savedOrder.getStatus().toString().toLowerCase() + ".",
            "order-status"
        );
        return savedOrder;
    }
    
    @Transactional
    public Order updateOrderStatusByOrderId(String orderId, String status) {
        Order order = orderRepository.findByOrderId(orderId)
                .orElseThrow(() -> new RuntimeException("Order not found"));
        
        try {
            order.setStatus(Order.OrderStatus.valueOf(status.toUpperCase()));
        } catch (IllegalArgumentException e) {
            throw new RuntimeException("Invalid status: " + status);
        }
        
        Order savedOrder = orderRepository.save(order);
        notificationService.createForCustomer(
            savedOrder.getCustomer(),
            savedOrder,
            "Order Status Updated",
            "Your order #" + savedOrder.getOrderId() + " is now " + savedOrder.getStatus().toString().toLowerCase() + ".",
            "order-status"
        );
        return savedOrder;
    }
    
    @Transactional
    public Order updateOrder(Long orderId, OrderRequest request) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new RuntimeException("Order not found"));
        
        // Only allow editing if status is PENDING
        if (order.getStatus() != Order.OrderStatus.PENDING) {
            throw new RuntimeException("Cannot edit order after it has been confirmed. Current status: " + order.getStatus());
        }
        
        if (request.getDeliveryAddress() != null) {
            order.setDeliveryAddress(request.getDeliveryAddress());
        }
        if (request.getPhoneNumber() != null) {
            order.setPhoneNumber(request.getPhoneNumber());
        }
        if (request.getSpecialInstructions() != null) {
            order.setSpecialInstructions(request.getSpecialInstructions());
        }
        // Update items if provided
        if (request.getItems() != null && !request.getItems().isEmpty()) {
            // Clear existing items
            order.getItems().clear();
            
            // Add new items and calculate total
            double calculatedTotal = 0.0;
            for (OrderRequest.OrderItemRequest itemRequest : request.getItems()) {
                OrderItem item = new OrderItem();
                item.setOrder(order);
                item.setType(itemRequest.getType());
                item.setQuantity(itemRequest.getQuantity());
                
                // Persist photos as-is (data URLs, base64, or URLs)
                List<String> photos = itemRequest.getPhotos() != null ? new ArrayList<>(itemRequest.getPhotos()) : new ArrayList<>();
                item.setPhotos(photos);
                
                item.setServices(itemRequest.getServices() != null ? itemRequest.getServices() : new ArrayList<>());
                item.setBasePrice(itemRequest.getBasePrice());
                item.setServicePrice(itemRequest.getServicePrice() != null ? itemRequest.getServicePrice() : 0.0);
                
                // Ensure consistent price calculation: basePrice * quantity + servicePrice
                double itemTotalPrice = (itemRequest.getBasePrice() * itemRequest.getQuantity()) + 
                                       (itemRequest.getServicePrice() != null ? itemRequest.getServicePrice() : 0.0);
                item.setTotalPrice(itemTotalPrice);
                calculatedTotal += itemTotalPrice;
                
                // Preserve existing item status if available, otherwise default to PENDING
                if (itemRequest.getStatus() != null) {
                    try {
                        item.setStatus(Order.OrderStatus.valueOf(itemRequest.getStatus().toUpperCase()));
                    } catch (IllegalArgumentException e) {
                        item.setStatus(Order.OrderStatus.PENDING);
                    }
                } else {
                    item.setStatus(Order.OrderStatus.PENDING);
                }
                order.getItems().add(item);
            }
            
            // Recalculate totalAmount from items
            order.setTotalAmount(calculatedTotal);
        } else if (request.getTotalAmount() != null) {
            // Only update totalAmount if items are not being updated
            order.setTotalAmount(request.getTotalAmount());
        }
        
        Order savedOrder = orderRepository.save(order);
        notificationService.createForCustomer(
            savedOrder.getCustomer(),
            savedOrder,
                "Payment Updated",
            "Your payment for order #" + savedOrder.getOrderId() + " is now " + savedOrder.getPaymentStatus().toString().toLowerCase() + ".",
            "payment-updated"
        );
        if (savedOrder.getShop() != null) {
            notificationService.createForShop(
                savedOrder.getShop(),
                savedOrder,
                "Payment Updated",
                "Payment for order #" + savedOrder.getOrderId() + " is now " + savedOrder.getPaymentStatus().toString().toLowerCase() + ".",
                "payment-updated"
            );
        }
        return savedOrder;
    }
    
    @Transactional
    public Order updateOrderByIdentifier(String identifier, OrderRequest request) {
        Order order = getOrderByIdentifier(identifier);
        
        // Only allow editing if status is PENDING
        if (order.getStatus() != Order.OrderStatus.PENDING) {
            throw new RuntimeException("Cannot edit order after it has been confirmed. Current status: " + order.getStatus());
        }
        
        if (request.getDeliveryAddress() != null) {
            order.setDeliveryAddress(request.getDeliveryAddress());
        }
        if (request.getPhoneNumber() != null) {
            order.setPhoneNumber(request.getPhoneNumber());
        }
        if (request.getSpecialInstructions() != null) {
            order.setSpecialInstructions(request.getSpecialInstructions());
        }
        // Update items if provided
        if (request.getItems() != null && !request.getItems().isEmpty()) {
            // Clear existing items
            order.getItems().clear();
            
            // Add new items and calculate total
            double calculatedTotal = 0.0;
            for (OrderRequest.OrderItemRequest itemRequest : request.getItems()) {
                OrderItem item = new OrderItem();
                item.setOrder(order);
                item.setType(itemRequest.getType());
                item.setQuantity(itemRequest.getQuantity());
                
                // Persist photos as-is (data URLs, base64, or URLs)
                List<String> photos = itemRequest.getPhotos() != null ? new ArrayList<>(itemRequest.getPhotos()) : new ArrayList<>();
                item.setPhotos(photos);
                
                item.setServices(itemRequest.getServices() != null ? itemRequest.getServices() : new ArrayList<>());
                item.setBasePrice(itemRequest.getBasePrice());
                item.setServicePrice(itemRequest.getServicePrice() != null ? itemRequest.getServicePrice() : 0.0);
                
                // Ensure consistent price calculation: basePrice * quantity + servicePrice
                double itemTotalPrice = (itemRequest.getBasePrice() * itemRequest.getQuantity()) + 
                                       (itemRequest.getServicePrice() != null ? itemRequest.getServicePrice() : 0.0);
                item.setTotalPrice(itemTotalPrice);
                calculatedTotal += itemTotalPrice;
                
                // Preserve existing item status if available, otherwise default to PENDING
                if (itemRequest.getStatus() != null) {
                    try {
                        item.setStatus(Order.OrderStatus.valueOf(itemRequest.getStatus().toUpperCase()));
                    } catch (IllegalArgumentException e) {
                        item.setStatus(Order.OrderStatus.PENDING);
                    }
                } else {
                    item.setStatus(Order.OrderStatus.PENDING);
                }
                order.getItems().add(item);
            }
            
            // Recalculate totalAmount from items
            order.setTotalAmount(calculatedTotal);
        } else if (request.getTotalAmount() != null) {
            // Only update totalAmount if items are not being updated
            order.setTotalAmount(request.getTotalAmount());
        }
        
        Order savedOrder = orderRepository.save(order);
        notificationService.createForCustomer(
            savedOrder.getCustomer(),
            savedOrder,
            "Payment Updated",
            "Your payment for order #" + savedOrder.getOrderId() + " is now " + savedOrder.getPaymentStatus().toString().toLowerCase() + ".",
            "payment-updated"
        );
        if (savedOrder.getShop() != null) {
            notificationService.createForShop(
                savedOrder.getShop(),
                savedOrder,
                "Payment Updated",
                "Payment for order #" + savedOrder.getOrderId() + " is now " + savedOrder.getPaymentStatus().toString().toLowerCase() + ".",
                "payment-updated"
            );
        }
        return savedOrder;
    }
    
    @Transactional
    public Order updatePaymentStatus(Long orderId, String paymentStatus) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new RuntimeException("Order not found"));
        
        try {
            order.setPaymentStatus(Order.PaymentStatus.valueOf(paymentStatus.toUpperCase()));
        } catch (IllegalArgumentException e) {
            throw new RuntimeException("Invalid payment status: " + paymentStatus);
        }
        
        return orderRepository.save(order);
    }
    
    @Transactional
    public Order updatePaymentStatusByIdentifier(String identifier, String paymentStatus) {
        Order order = getOrderByIdentifier(identifier);
        
        try {
            order.setPaymentStatus(Order.PaymentStatus.valueOf(paymentStatus.toUpperCase()));
        } catch (IllegalArgumentException e) {
            throw new RuntimeException("Invalid payment status: " + paymentStatus);
        }
        
        return orderRepository.save(order);
    }

    @Transactional
    public Order toggleItemServiceCompletion(String orderId, Long itemId, String service) {
        Order order = getOrderByOrderId(orderId);
        
        OrderItem item = order.getItems().stream()
                .filter(i -> i.getId().equals(itemId))
                .findFirst()
                .orElseThrow(() -> new RuntimeException("Item not found in order"));
        
        if (!item.getServices().contains(service)) {
            throw new RuntimeException("Service not found in item services");
        }
        
        List<String> completedServices = item.getCompletedServices();
        if (completedServices == null) {
            completedServices = new ArrayList<>();
            item.setCompletedServices(completedServices);
        }
        
        if (completedServices.contains(service)) {
            completedServices.remove(service);
        } else {
            completedServices.add(service);
        }
        
        return orderRepository.save(order);
    }

    @Transactional
    public Order updateItemStatus(String orderId, Long itemId, String status) {
        Order order = getOrderByOrderId(orderId);
        
        OrderItem item = order.getItems().stream()
                .filter(i -> i.getId().equals(itemId))
                .findFirst()
                .orElseThrow(() -> new RuntimeException("Item not found in order"));
        
        try {
            Order.OrderStatus newStatus = Order.OrderStatus.valueOf(status.toUpperCase());
            item.setStatus(newStatus);
            
            // Send notification to customer when item status changes to ready (including from found)
            if (newStatus == Order.OrderStatus.READY) {
                notificationService.createForCustomer(
                    order.getCustomer(),
                    order,
                    "Item Status Updated",
                    "Item in order #" + order.getOrderId() + " is now ready.",
                    "item-status"
                );
            }
        } catch (IllegalArgumentException e) {
            throw new RuntimeException("Invalid status: " + status);
        }
        
        return orderRepository.save(order);
    }
    
    /**
     * Remove items from an order (used when items are marked as lost and moved to a separate order)
     * This method allows removing items regardless of order status
     */
    /**
     * Remove items from an order (used when items are marked as lost and moved to a separate order)
     * This method allows removing items regardless of order status
     * 
     * @param orderId The order identifier
     * @param itemIdsToRemove List of item IDs to remove
     * @return Updated order with items removed
     * @throws RuntimeException if order not found or validation fails
     */
    @Transactional
    public Order removeItemsFromOrder(String orderId, List<Long> itemIdsToRemove) {
        if (itemIdsToRemove == null || itemIdsToRemove.isEmpty()) {
            throw new RuntimeException("Item IDs list cannot be empty");
        }
        
        Order order = getOrderByOrderId(orderId);
        
        int initialItemCount = order.getItems().size();
        
        // Remove items by ID
        order.getItems().removeIf(item -> itemIdsToRemove.contains(item.getId()));
        
        int removedCount = initialItemCount - order.getItems().size();
        if (removedCount == 0) {
            throw new RuntimeException("No items were found to remove");
        }
        
        // Recalculate total amount from remaining items
        double newTotal = order.getItems().stream()
                .mapToDouble(item -> item.getTotalPrice() != null ? item.getTotalPrice() : 0.0)
                .sum();
        order.setTotalAmount(newTotal);
        
        return orderRepository.save(order);
    }
}

// update 9
