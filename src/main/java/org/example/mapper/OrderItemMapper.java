package org.example.mapper;

import org.example.controller.dto.OrderItemResponse;
import org.example.repository.Entities.CartItemEntity;
import org.example.repository.Entities.OrderItemEntity;
import org.springframework.stereotype.Component;

@Component
public class OrderItemMapper {
    public OrderItemResponse toResponse(OrderItemEntity entity) {
        return OrderItemResponse.builder()
            .productName(entity.getProductName())
            .price(entity.getFixedPrice())
            .productId(entity.getProduct() != null ? entity.getProduct().getId() : null)
            .quantity(entity.getQuantity())
            .build();
    }

    public OrderItemEntity toEntity(CartItemEntity cartItemEntity) {
        return OrderItemEntity.builder()
            .fixedPrice(cartItemEntity.getProduct().getPrice())
            .product(cartItemEntity.getProduct())
            .quantity(cartItemEntity.getQuantity())
            .productName(cartItemEntity.getProduct().getName())
            .build();
    }
}
