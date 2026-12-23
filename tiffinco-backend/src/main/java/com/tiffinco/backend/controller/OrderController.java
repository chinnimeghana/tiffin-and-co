package com.tiffinco.backend.controller;

import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import com.tiffinco.backend.entity.Order;
import com.tiffinco.backend.entity.OrderStatusHistory;
import com.tiffinco.backend.entity.User;
import com.tiffinco.backend.repository.OrderItemRepository;
import com.tiffinco.backend.repository.OrderRepository;
import com.tiffinco.backend.repository.OrderStatusHistoryRepository;
import com.tiffinco.backend.service.AuthHelperService;
import com.tiffinco.backend.service.OrderService;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderRepository orderRepo;
    private final OrderItemRepository orderItemRepo;
    private final OrderStatusHistoryRepository historyRepo;
    private final OrderService orderService;
    private final AuthHelperService authHelper;

    public OrderController(
            OrderRepository orderRepo,
            OrderItemRepository orderItemRepo,
            OrderStatusHistoryRepository historyRepo,
            OrderService orderService,
            AuthHelperService authHelper) {
        this.orderRepo = orderRepo;
        this.orderItemRepo = orderItemRepo;
        this.historyRepo = historyRepo;
        this.orderService = orderService;
        this.authHelper = authHelper;
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> placeOrder(
            @RequestBody Map<String, Object> body,
            Authentication auth) {
        User user = authHelper.requireUser(auth);
        Order order = orderService.placeCartOrder(user, body);
        return ResponseEntity.status(HttpStatus.CREATED).body(orderService.enrichOrder(order));
    }

    @GetMapping
    public List<Map<String, Object>> myOrders(Authentication auth) {
        User user = authHelper.requireUser(auth);
        return orderRepo.findByUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .map(orderService::enrichOrder)
                .toList();
    }

    @GetMapping("/{id}")
    public Map<String, Object> orderDetail(@PathVariable String id, Authentication auth) {
        User user = authHelper.requireUser(auth);
        Order order = orderRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));

        boolean isOwner = order.getUserId().equals(user.getId());
        boolean isAdmin = authHelper.isAdmin(user.getId());
        if (!isOwner && !isAdmin) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not your order");
        }

        return Map.of(
                "order", orderService.enrichOrder(order),
                "items", orderItemRepo.findByOrderId(order.getId()),
                "statusHistory", historyRepo.findByOrderIdOrderByChangedAtAsc(order.getId())
        );
    }

    @PostMapping("/{id}/mock-pay")
    @Transactional
    public Map<String, Object> mockPay(
            @PathVariable String id,
            @RequestBody(required = false) Map<String, Object> body,
            Authentication auth) {
        User user = authHelper.requireUser(auth);
        Order order = orderRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));

        if (!order.getUserId().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not your order");
        }
        if ("CANCELLED".equals(order.getOrderStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cancelled orders cannot be paid");
        }
        if ("PAID".equals(order.getPaymentStatus())) {
            return orderService.enrichOrder(order);
        }

        boolean succeed = body == null || body.get("succeed") == null || Boolean.parseBoolean(body.get("succeed").toString());
        if (body != null && body.get("paymentMethod") != null) {
            order.setPaymentMethod(body.get("paymentMethod").toString().trim().toUpperCase());
        }
        order.setPaymentStatus(succeed ? "PAID" : "FAILED");
        if (succeed && "PLACED".equals(order.getOrderStatus())) {
            order.setOrderStatus("CONFIRMED");
            OrderStatusHistory history = new OrderStatusHistory();
            history.setOrderId(order.getId());
            history.setStatus("CONFIRMED");
            historyRepo.save(history);
        }
        return orderService.enrichOrder(orderRepo.save(order));
    }

    @PostMapping("/{id}/cancel")
    public Map<String, Object> cancelOrder(@PathVariable String id, Authentication auth) {
        User user = authHelper.requireUser(auth);
        Order order = orderRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));

        if (!order.getUserId().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not your order");
        }
        if (!"PLACED".equals(order.getOrderStatus()) && !"CONFIRMED".equals(order.getOrderStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Order can no longer be cancelled once preparation begins");
        }

        return orderService.enrichOrder(orderService.updateStatus(order, "CANCELLED", true));
    }
}
