package org.example.controller;

import org.example.controller.dto.OrderResponse;
import org.example.repository.Entities.OrderEntity.OrderStatus;
import org.example.service.OrderService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/orders")
public class OrderController {
    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @GetMapping
    public ResponseEntity<List<OrderResponse>> getAllOrders(@AuthenticationPrincipal UserDetails user) {
        List<OrderResponse> responses = orderService.getAllOrders(user.getUsername());
        return ResponseEntity.status(HttpStatus.OK).body(responses);
    }

    @GetMapping("/{id}")
    public ResponseEntity<OrderResponse> getOrderById(
        @AuthenticationPrincipal UserDetails user,
        @PathVariable Long id
    ) {
        OrderResponse response = orderService.getOrderById(user.getUsername(), id);
        return ResponseEntity.status(HttpStatus.OK).body(response);
    }

    @PostMapping
    public ResponseEntity<OrderResponse> createOrder(@AuthenticationPrincipal UserDetails user) {
        OrderResponse response = orderService.createOrder(user.getUsername());
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Void> changeOrderStatus(
        @AuthenticationPrincipal UserDetails user,
        @PathVariable Long id,
        @RequestParam OrderStatus orderStatus
    ) {
        orderService.changeOrderStatus(user.getUsername(), id, orderStatus);
        return ResponseEntity.status(HttpStatus.OK).build();
    }
}
