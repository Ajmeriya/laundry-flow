package com.laundryflow.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "order_items")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class OrderItem {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "order_id", nullable = false)
    private Order order;
    
    @Column(nullable = false)
    private String type;
    
    @Column(nullable = false)
    private Integer quantity;
    
    @ElementCollection
    @CollectionTable(name = "order_item_photos", joinColumns = @JoinColumn(name = "order_item_id"))
    @Column(name = "photo_url", columnDefinition = "TEXT")
    private List<String> photos = new ArrayList<>();
    
    @ElementCollection
    @CollectionTable(name = "order_item_services", joinColumns = @JoinColumn(name = "order_item_id"))
    @Column(name = "service")
    private List<String> services = new ArrayList<>();
    
    @ElementCollection
    @CollectionTable(name = "order_item_completed_services", joinColumns = @JoinColumn(name = "order_item_id"))
    @Column(name = "service")
    private List<String> completedServices = new ArrayList<>();
    
    @Column(nullable = false)
    private Double basePrice;
    
    @Column(nullable = false)
    private Double servicePrice;
    
    @Column(nullable = false)
    private Double totalPrice;
    
    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    private Order.OrderStatus status = Order.OrderStatus.PENDING;
}

// update 20
