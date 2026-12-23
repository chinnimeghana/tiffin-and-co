package com.tiffinco.backend.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import com.tiffinco.backend.entity.OrderItem;

public interface OrderItemRepository extends JpaRepository<OrderItem, String> {
    List<OrderItem> findByOrderId(String orderId);
}