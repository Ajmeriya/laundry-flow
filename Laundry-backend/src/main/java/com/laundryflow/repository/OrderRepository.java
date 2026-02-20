package com.laundryflow.repository;

import com.laundryflow.entity.Order;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface OrderRepository extends JpaRepository<Order, Long> {
    Optional<Order> findByOrderId(String orderId);
    List<Order> findByCustomerId(Long customerId);
    List<Order> findByShopId(Long shopId);
    List<Order> findByShopIdAndCreatedAtBetween(Long shopId, LocalDateTime from, LocalDateTime to);
}

// update 37
