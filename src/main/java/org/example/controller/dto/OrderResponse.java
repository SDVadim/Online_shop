package org.example.controller.dto;

import lombok.Builder;
import lombok.Setter;
import org.example.repository.Entities.OrderEntity.OrderStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

@Builder(toBuilder = true)
public record OrderResponse(
    Long id,
    Instant time,
    BigDecimal totalPrice,
    OrderStatus status,
    List<OrderItemResponse> orderItems
) {}
