package com.laundryflow.controller;

import com.laundryflow.entity.Order;
import com.laundryflow.entity.Shop;
import com.laundryflow.service.OrderService;
import com.laundryflow.service.ShopService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/shops")
@CrossOrigin(origins = "*")
public class ShopController {
    
    @Autowired
    private ShopService shopService;

    @Autowired
    private OrderService orderService;
    
    @GetMapping
    public ResponseEntity<?> getShops(@RequestParam(required = false) String city) {
        try {
            List<Shop> shops;
            if (city != null && !city.isEmpty()) {
                shops = shopService.getShopsByCity(city);
            } else {
                shops = shopService.getAllShops();
            }
            
            return ResponseEntity.ok(shops.stream()
                    .map(this::mapShopToResponse)
                    .toList());
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("message", e.getMessage()));
        }
    }
    
    @GetMapping("/{id}")
    public ResponseEntity<?> getShop(@PathVariable String id) {
        try {
            Shop shop = shopService.resolveShop(id);
            return ResponseEntity.ok(mapShopToResponse(shop));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", e.getMessage()));
        }
    }
    
    @PutMapping("/{id}/categories")
    public ResponseEntity<?> updateCategories(@PathVariable String id, @RequestBody Map<String, Double> categories) {
        try {
            Shop shop = shopService.resolveShop(id);
            Shop updatedShop = shopService.updateShopCategories(shop.getId(), categories);
            return ResponseEntity.ok(mapShopToResponse(updatedShop));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage()));
        }
    }
    
    @PutMapping("/{id}")
    public ResponseEntity<?> updateShopInfo(@PathVariable String id, @RequestBody Map<String, String> request) {
        try {
            Shop shop = shopService.resolveShop(id);
            Shop updatedShop = shopService.updateShopInfo(
                    shop.getId(),
                    request.get("name"),
                    request.get("city"),
                    request.get("phone"),
                    request.get("address")
            );
            return ResponseEntity.ok(mapShopToResponse(updatedShop));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage()));
        }
    }
    
    @PostMapping("/{id}/custom-categories")
    public ResponseEntity<?> addCustomCategory(@PathVariable String id, @RequestBody Map<String, Object> request) {
        try {
            Shop shop = shopService.resolveShop(id);
            String categoryName = (String) request.get("name");
            Object priceValue = request.get("price");
            if (priceValue == null) {
                return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                        .body(Map.of("message", "Price is required"));
            }
            Double price = priceValue instanceof Number
                    ? ((Number) priceValue).doubleValue()
                    : Double.parseDouble(priceValue.toString());
            Shop updatedShop = shopService.addCustomCategory(shop.getId(), categoryName, price);
            return ResponseEntity.ok(mapShopToResponse(updatedShop));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage()));
        }
    }
    
    @DeleteMapping("/{id}/custom-categories/{categoryName}")
    public ResponseEntity<?> removeCustomCategory(@PathVariable String id, @PathVariable String categoryName) {
        try {
            Shop shop = shopService.resolveShop(id);
            Shop updatedShop = shopService.removeCustomCategory(shop.getId(), categoryName);
            return ResponseEntity.ok(mapShopToResponse(updatedShop));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage()));
        }
    }
    
    @PostMapping("/{id}/unavailable-dates")
    public ResponseEntity<?> addUnavailableDate(@PathVariable String id, @RequestBody Map<String, String> request) {
        try {
            Shop shop = shopService.resolveShop(id);
            String date = request.get("date");
            Shop updatedShop = shopService.addUnavailableDate(shop.getId(), date);
            return ResponseEntity.ok(mapShopToResponse(updatedShop));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage()));
        }
    }
    
    @DeleteMapping("/{id}/unavailable-dates/{date}")
    public ResponseEntity<?> removeUnavailableDate(@PathVariable String id, @PathVariable String date) {
        try {
            Shop shop = shopService.resolveShop(id);
            Shop updatedShop = shopService.removeUnavailableDate(shop.getId(), date);
            return ResponseEntity.ok(mapShopToResponse(updatedShop));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage()));
        }
    }

    // Orders for shop owner
    @GetMapping("/{id}/orders")
    public ResponseEntity<?> getOrdersForShop(@PathVariable String id) {
        try {
            List<Order> orders = orderService.getOrdersByShopIdentifier(id);
            return ResponseEntity.ok(orders.stream().map(this::mapOrderToResponse).toList());
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage()));
        }
    }

    @GetMapping("/{id}/orders/range")
    public ResponseEntity<?> getOrdersForShopRange(@PathVariable String id,
                                                   @RequestParam String from,
                                                   @RequestParam String to) {
        try {
            LocalDate fromDate = LocalDate.parse(from);
            LocalDate toDate = LocalDate.parse(to);
            LocalDateTime start = fromDate.atStartOfDay();
            LocalDateTime end = toDate.atTime(LocalTime.MAX);
            List<Order> orders = orderService.getOrdersByShopIdentifierAndRange(id, start, end);
            return ResponseEntity.ok(orders.stream().map(this::mapOrderToResponse).toList());
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage()));
        }
    }

    @GetMapping("/{id}/orders/summary")
    public ResponseEntity<?> getOrdersSummary(@PathVariable String id,
                                              @RequestParam(required = false) String from,
                                              @RequestParam(required = false) String to) {
        try {
            List<Order> orders;
            if (from != null && to != null && !from.isEmpty() && !to.isEmpty()) {
                LocalDate fromDate = LocalDate.parse(from);
                LocalDate toDate = LocalDate.parse(to);
                LocalDateTime start = fromDate.atStartOfDay();
                LocalDateTime end = toDate.atTime(LocalTime.MAX);
                orders = orderService.getOrdersByShopIdentifierAndRange(id, start, end);
            } else {
                orders = orderService.getOrdersByShopIdentifier(id);
            }

            long totalOrders = orders.size();
            long totalItems = orders.stream()
                    .flatMap(order -> order.getItems().stream())
                    .mapToLong(item -> item.getQuantity() == null ? 0 : item.getQuantity())
                    .sum();
            double totalAmount = orders.stream()
                    .mapToDouble(order -> order.getTotalAmount() == null ? 0.0 : order.getTotalAmount())
                    .sum();

            Map<String, Long> statusCounts = new HashMap<>();
            orders.forEach(order -> {
                String status = order.getStatus() == null ? "unknown" : order.getStatus().toString().toLowerCase();
                statusCounts.put(status, statusCounts.getOrDefault(status, 0L) + 1);
            });

            Map<String, Object> summary = new HashMap<>();
            summary.put("totalOrders", totalOrders);
            summary.put("totalItems", totalItems);
            summary.put("totalAmount", totalAmount);
            summary.put("statusCounts", statusCounts);
            return ResponseEntity.ok(summary);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage()));
        }
    }

    @PatchMapping("/{id}/orders/{orderId}/status")
    public ResponseEntity<?> updateOrderStatusForShop(@PathVariable String id,
                                                      @PathVariable String orderId,
                                                      @RequestBody Map<String, String> request) {
        try {
            String status = request.get("status");
                Order order = orderService.updateOrderStatusByOrderId(orderId, status);
                boolean isSameShop = order.getShop() != null && (
                    id.equals(order.getShop().getFrontendId()) || id.equals(order.getShop().getId().toString())
                );
                if (!isSameShop) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN)
                        .body(Map.of("message", "Order does not belong to this shop"));
            }
            return ResponseEntity.ok(mapOrderToResponse(order));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage()));
        }
    }

    @PatchMapping("/{id}/orders/{orderId}/payment")
    public ResponseEntity<?> updatePaymentStatusForShop(@PathVariable String id,
                                                        @PathVariable String orderId,
                                                        @RequestBody Map<String, String> request) {
        try {
                String paymentStatus = request.get("paymentStatus");
                Order baseOrder = orderService.getOrderByOrderId(orderId);
                Order order = orderService.updatePaymentStatusByIdentifier(baseOrder.getId().toString(), paymentStatus);
                boolean isSameShop = order.getShop() != null && (
                    id.equals(order.getShop().getFrontendId()) || id.equals(order.getShop().getId().toString())
                );
                if (!isSameShop) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN)
                        .body(Map.of("message", "Order does not belong to this shop"));
            }
            return ResponseEntity.ok(mapOrderToResponse(order));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage()));
        }
    }

    @PatchMapping("/{id}/orders/{orderId}/items/{itemId}/services/{service}/toggle")
    public ResponseEntity<?> toggleServiceCompletion(@PathVariable String id,
                                                      @PathVariable String orderId,
                                                      @PathVariable Long itemId,
                                                      @PathVariable String service) {
        try {
            Order order = orderService.toggleItemServiceCompletion(orderId, itemId, service);
            boolean isSameShop = order.getShop() != null && (
                id.equals(order.getShop().getFrontendId()) || id.equals(order.getShop().getId().toString())
            );
            if (!isSameShop) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN)
                        .body(Map.of("message", "Order does not belong to this shop"));
            }
            return ResponseEntity.ok(mapOrderToResponse(order));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage()));
        }
    }

    @PatchMapping("/{id}/orders/{orderId}/items/{itemId}/status")
    public ResponseEntity<?> updateItemStatus(@PathVariable String id,
                                             @PathVariable String orderId,
                                             @PathVariable Long itemId,
                                             @RequestBody Map<String, String> request) {
        try {
            String status = request.get("status");
            Order order = orderService.updateItemStatus(orderId, itemId, status);
            boolean isSameShop = order.getShop() != null && (
                id.equals(order.getShop().getFrontendId()) || id.equals(order.getShop().getId().toString())
            );
            if (!isSameShop) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN)
                        .body(Map.of("message", "Order does not belong to this shop"));
            }
            return ResponseEntity.ok(mapOrderToResponse(order));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage()));
        }
    }
    
    private Map<String, Object> mapShopToResponse(Shop shop) {
        Map<String, Object> response = new HashMap<>();
        response.put("id", shop.getId());
        response.put("name", shop.getName());
        response.put("email", shop.getEmail());
        response.put("phone", shop.getPhone());
        response.put("city", shop.getCity());
        response.put("address", shop.getAddress());
        response.put("frontendId", shop.getFrontendId());
        response.put("categories", shop.getCategories());
        response.put("customCategories", shop.getCustomCategories());
        response.put("unavailableDates", shop.getUnavailableDates());
        return response;
    }

    private Map<String, Object> mapOrderToResponse(Order order) {
        Map<String, Object> response = new HashMap<>();
        response.put("id", order.getId());
        response.put("orderId", order.getOrderId());
        response.put("customerId", order.getCustomer().getId());
        String customerFrontendId = order.getCustomer().getFrontendId();
        response.put("customerFrontendId", customerFrontendId);
        response.put("cid", customerFrontendId);
        response.put("customerName", order.getCustomerName());
        response.put("customerEmail", order.getCustomerEmail());
        response.put("shopOwnerId", order.getShopOwnerId());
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

// update 16
