package org.example.controller;

import org.example.controller.dto.OrderResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/orders")
public class OrderController {
    @GetMapping
    public ResponseEntity<List<OrderResponse>> getAllOrders(@AuthenticationPrincipal UserDetails user) {
        return null;
    }


    @GetMapping("/{id}")
    public ResponseEntity<OrderResponse> getOrderById(
        @AuthenticationPrincipal UserDetails user,
        @PathVariable Long id
    ) {
        return null;

    }

    @PostMapping
    public ResponseEntity<OrderResponse> createOrder(@AuthenticationPrincipal UserDetails user) {
        return null;

    }

    @PutMapping
    public ResponseEntity<OrderResponse> changeOrderStatus() {
        return null;
    }
}
