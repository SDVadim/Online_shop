package org.example.mapper;

import org.example.controller.dto.OrderResponse;
import org.example.repository.Entities.OrderEntity;
import org.springframework.stereotype.Component;

@Component
public class OrderMapper {
    public OrderResponse toResponse(OrderEntity entity) {
        return OrderResponse.builder()
            .id(entity.getId())
            .time(entity.getTimestamp())
            .totalPrice(entity.getTotalPrice())
            .status(entity.getStatus())
            .build();
    }
}
