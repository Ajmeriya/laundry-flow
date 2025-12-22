package com.laundryflow.controller;

import com.laundryflow.entity.Notification;
import com.laundryflow.service.NotificationService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/notifications")
@CrossOrigin(origins = "*")
public class NotificationController {

    @Autowired
    private NotificationService notificationService;

    @GetMapping
    public ResponseEntity<?> getNotifications(
            @RequestParam(required = false) String customerId,
            @RequestParam(required = false) String shopId,
            @RequestParam(required = false, defaultValue = "false") boolean unreadOnly) {
        try {
            if (customerId != null && !customerId.isBlank()) {
                List<Notification> notifications = notificationService.getForCustomer(customerId, unreadOnly);
                return ResponseEntity.ok(notifications.stream().map(this::mapNotification).toList());
            }
            if (shopId != null && !shopId.isBlank()) {
                List<Notification> notifications = notificationService.getForShop(shopId, unreadOnly);
                return ResponseEntity.ok(notifications.stream().map(this::mapNotification).toList());
            }
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "customerId or shopId is required"));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage()));
        }
    }

    @PatchMapping("/{id}/read")
    public ResponseEntity<?> markAsRead(@PathVariable Long id) {
        try {
            Notification notification = notificationService.markAsRead(id);
            return ResponseEntity.ok(mapNotification(notification));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage()));
        }
    }

    @PatchMapping("/mark-all-read")
    public ResponseEntity<?> markAllRead(
            @RequestParam(required = false) String customerId,
            @RequestParam(required = false) String shopId) {
        try {
            if (customerId != null && !customerId.isBlank()) {
                notificationService.markAllAsReadForCustomer(customerId);
                return ResponseEntity.ok(Map.of("message", "All notifications marked as read"));
            }
            if (shopId != null && !shopId.isBlank()) {
                notificationService.markAllAsReadForShop(shopId);
                return ResponseEntity.ok(Map.of("message", "All notifications marked as read"));
            }
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "customerId or shopId is required"));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage()));
        }
    }

    private Map<String, Object> mapNotification(Notification notification) {
        Map<String, Object> map = new HashMap<>();
        map.put("id", notification.getId());
        map.put("title", notification.getTitle());
        map.put("message", notification.getMessage());
        map.put("type", notification.getType());
        map.put("read", notification.isRead());
        map.put("createdAt", notification.getCreatedAt());
        map.put("orderId", notification.getOrder() != null ? notification.getOrder().getOrderId() : null);
        map.put("customerId", notification.getCustomer() != null ? notification.getCustomer().getId() : null);
        map.put("shopId", notification.getShop() != null ? notification.getShop().getId() : null);
        return map;
    }
}
// update 17
