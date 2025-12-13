package com.laundryflow.controller;

import com.laundryflow.dto.OrderRequest;
import com.laundryflow.entity.Order;
import com.laundryflow.service.OrderService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/orders")
@CrossOrigin(origins = "*")
public class OrderController {
    
    @Autowired
    private OrderService orderService;
    
    @PostMapping
    public ResponseEntity<?> createOrder(@RequestBody OrderRequest request) {
        try {
            Order order = orderService.createOrder(request);
            // Return full order details so frontend can display it immediately
            return ResponseEntity.ok(mapOrderToResponse(order));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage()));
        }
    }
    
    @GetMapping("/{id}")
    public ResponseEntity<?> getOrder(@PathVariable String id) {
        try {
            Order order = orderService.getOrderByIdentifier(id);
            return ResponseEntity.ok(mapOrderToResponse(order));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", e.getMessage()));
        }
    }
    
    @GetMapping("/orderId/{orderId}")
    public ResponseEntity<?> getOrderByOrderId(@PathVariable String orderId) {
        try {
            Order order = orderService.getOrderByOrderId(orderId);
            return ResponseEntity.ok(mapOrderToResponse(order));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", e.getMessage()));
        }
    }
    
    @GetMapping
    public ResponseEntity<?> getOrders(@RequestParam(required = false) String customerId,
                                       @RequestParam(required = false) String shopId) {
        try {
            List<Order> orders;
            if (customerId != null && !customerId.isEmpty()) {
                orders = orderService.getOrdersByCustomerIdentifier(customerId);
            } else if (shopId != null && !shopId.isEmpty()) {
                orders = orderService.getOrdersByShopIdentifier(shopId);
            } else {
                orders = orderService.getAllOrders();
            }
            
            return ResponseEntity.ok(orders.stream()
                    .map(this::mapOrderToResponse)
                    .toList());
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("message", e.getMessage()));
        }
    }
    
    @PatchMapping("/{id}/status")
    public ResponseEntity<?> updateOrderStatus(@PathVariable String id, @RequestBody Map<String, String> request) {
        try {
            String status = request.get("status");
            Order order = orderService.updateOrderStatusByIdentifier(id, status);
            return ResponseEntity.ok(mapOrderToResponse(order));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage()));
        }
    }
    
    @PatchMapping("/orderId/{orderId}/status")
    public ResponseEntity<?> updateOrderStatusByOrderId(@PathVariable String orderId, @RequestBody Map<String, String> request) {
        try {
            String status = request.get("status");
            Order order = orderService.updateOrderStatusByOrderId(orderId, status);
            return ResponseEntity.ok(mapOrderToResponse(order));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage()));
        }
    }
    
    @PatchMapping("/{id}")
    public ResponseEntity<?> updateOrder(@PathVariable String id, @RequestBody OrderRequest request) {
        try {
            Order order = orderService.updateOrderByIdentifier(id, request);
            return ResponseEntity.ok(mapOrderToResponse(order));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage()));
        }
    }
    
    @PatchMapping("/{id}/payment")
    public ResponseEntity<?> updatePaymentStatus(@PathVariable String id, @RequestBody Map<String, String> request) {
        try {
            String paymentStatus = request.get("paymentStatus");
            Order order = orderService.updatePaymentStatusByIdentifier(id, paymentStatus);
            return ResponseEntity.ok(mapOrderToResponse(order));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage()));
        }
    }
    
    @DeleteMapping("/orderId/{orderId}/items")
    public ResponseEntity<?> removeItemsFromOrder(@PathVariable String orderId, @RequestBody Map<String, Object> request) {
        try {
            @SuppressWarnings("unchecked")
            List<Integer> itemIds = (List<Integer>) request.get("itemIds");
            if (itemIds == null || itemIds.isEmpty()) {
                return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                        .body(Map.of("message", "itemIds is required"));
            }
            // Convert Integer list to Long list
            List<Long> itemIdsLong = itemIds.stream()
                    .map(Integer::longValue)
                    .toList();
            Order order = orderService.removeItemsFromOrder(orderId, itemIdsLong);
            return ResponseEntity.ok(mapOrderToResponse(order));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage()));
        }
    }
    
    private Map<String, Object> mapOrderToResponse(Order order) {
        Map<String, Object> response = new HashMap<>();
        response.put("id", order.getId());
        response.put("orderId", order.getOrderId());
        response.put("customerId", order.getCustomer().getId());
        // Add customerFrontendId for frontend matching
        String customerFrontendId = order.getCustomer().getFrontendId();
        response.put("customerFrontendId", customerFrontendId);
        // Also add as 'cid' for backward compatibility
        response.put("cid", customerFrontendId);
        response.put("customerName", order.getCustomerName());
        response.put("customerEmail", order.getCustomerEmail());
        response.put("shopOwnerId", order.getShopOwnerId());
        // Add shopFrontendId if shop exists
        if (order.getShop() != null) {
            response.put("shopFrontendId", order.getShop().getFrontendId());
        }
        response.put("shopOwnerName", order.getShopOwnerName());
        response.put("city", order.getCity());
        response.put("items", order.getItems().stream().map(item -> {
            Map<String, Object> itemMap = new HashMap<>();
            itemMap.put("id", item.getId());
            itemMap.put("type", item.getType());
            itemMap.put("quantity", item.getQuantity());
            itemMap.put("photos", item.getPhotos());
            itemMap.put("services", item.getServices());
            itemMap.put("completedServices", item.getCompletedServices());
            itemMap.put("status", item.getStatus() != null ? item.getStatus().toString().toLowerCase() : "pending");
            itemMap.put("basePrice", item.getBasePrice());
            itemMap.put("servicePrice", item.getServicePrice());
            itemMap.put("totalPrice", item.getTotalPrice());
            return itemMap;
        }).toList());
        response.put("totalAmount", order.getTotalAmount());
        response.put("deliveryAddress", order.getDeliveryAddress());
        response.put("phoneNumber", order.getPhoneNumber());
        response.put("specialInstructions", order.getSpecialInstructions());
        response.put("status", order.getStatus().toString().toLowerCase());
        response.put("paymentStatus", order.getPaymentStatus().toString().toLowerCase());
        response.put("createdAt", order.getCreatedAt());
        response.put("updatedAt", order.getUpdatedAt());
        response.put("estimatedDelivery", order.getEstimatedDelivery());
        return response;
    }
}

// update 14
