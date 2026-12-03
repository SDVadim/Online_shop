package org.example.service;

import org.example.controller.dto.OrderResponse;
import org.example.exception.ResourceNotFoundException;
import org.example.mapper.OrderItemMapper;
import org.example.mapper.OrderMapper;
import org.example.repository.Entities.CartItemEntity;
import org.example.repository.Entities.OrderEntity;
import org.example.repository.Entities.OrderEntity.OrderStatus;

import org.example.repository.Entities.OrderItemEntity;
import org.example.repository.Entities.UserEntity;
import org.example.repository.OrderItemsRepository;
import org.example.repository.OrdersRepository;
import org.example.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;


@Service
public class OrderService {
    private final OrdersRepository ordersRepository;
    private final OrderItemsRepository orderItemsRepository;
    private final UserRepository userRepository;
    private final CartService cartService;
    private final OrderItemMapper orderItemMapper;
    private final OrderMapper orderMapper;

    public OrderService(
        OrdersRepository ordersRepository,
        OrderItemsRepository orderItemsRepository,
        UserRepository userRepository,
        CartService cartService,
        OrderItemMapper orderItemMapper,
        OrderMapper orderMapper
    ) {
        this.ordersRepository = ordersRepository;
        this.orderItemsRepository = orderItemsRepository;
        this.userRepository = userRepository;
        this.cartService = cartService;
        this.orderItemMapper = orderItemMapper;
        this.orderMapper = orderMapper;
    }

    public OrderResponse buildResponse(OrderEntity entity, List<OrderItemEntity> itemEntities) {
        OrderResponse orderResponse = orderMapper.toResponse(entity);
        return orderResponse.toBuilder()
            .orderItems(
                itemEntities.stream()
                    .map(orderItemMapper::toResponse)
                    .toList()
            )
            .build();
    }

    @Transactional
    public OrderResponse createOrder(String email) {
        UserEntity user = userRepository.findByEmailForCartUpdate(email).orElseThrow(() ->
            new ResourceNotFoundException("User does not exist"));

        List<CartItemEntity> cartItems = cartService.getCartToOrder(user.getId());

        List<OrderItemEntity> orderItemEntities = cartItems.stream()
            .map(orderItemMapper::toEntity)
            .toList();

        BigDecimal totalPrice = orderItemEntities.stream()
            .map(entity -> {
                return entity.getFixedPrice().multiply(new BigDecimal(entity.getQuantity()));
            })
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        OrderEntity orderEntity = OrderEntity.builder()
            .totalPrice(totalPrice)
            .user(user)
            .timestamp(Instant.now())
            .status(OrderStatus.CREATED)
            .build();
        orderEntity = ordersRepository.save(orderEntity);

        List<OrderItemEntity> savedOrderItems = new ArrayList<>();
        OrderEntity finalOrderEntity = orderEntity;
        orderItemEntities.forEach(orderItemEntity -> {
            orderItemEntity.setOrder(finalOrderEntity);
            savedOrderItems.add(orderItemsRepository.save(orderItemEntity));
        });
        cartService.clearCart(email);
        return buildResponse(orderEntity, savedOrderItems);
    }

    @Transactional
    public List<OrderResponse> getAllOrders(String email) {
        UserEntity user = userRepository.findByEmailForCartUpdate(email).orElseThrow(() ->
            new ResourceNotFoundException("User does not exist"));

        List<OrderEntity> orderEntities = ordersRepository.findByUserId(user.getId());
        List<OrderResponse> orderResponses = new ArrayList<>();
        orderEntities.forEach(orderEntity -> {
            List<OrderItemEntity> orderItemEntities = orderItemsRepository.findByOrderId(orderEntity.getId());
            orderResponses.add(buildResponse(orderEntity, orderItemEntities));
        });
        return orderResponses;
    }

    @Transactional
    public OrderResponse getOrderById(String email, Long id) {
        UserEntity user = userRepository.findByEmailForCartUpdate(email).orElseThrow(() ->
            new ResourceNotFoundException("User does not exist"));

        OrderEntity orderEntity = ordersRepository.findByUserIdAndId(user.getId(), id).orElseThrow(() ->
            new ResourceNotFoundException("Order does not exist"));

        List<OrderItemEntity> orderItemEntities = orderItemsRepository.findByOrderId(orderEntity.getId());
        return buildResponse(orderEntity, orderItemEntities);
    }

    public void changeOrderStatus(String email,Long orderId, OrderStatus orderStatus) {
        UserEntity user = userRepository.findByEmailForCartUpdate(email).orElseThrow(() ->
            new ResourceNotFoundException("User does not exist"));
        OrderEntity orderEntity = ordersRepository.findByUserIdAndId(user.getId(), orderId).orElseThrow(
            () -> new ResourceNotFoundException("Order does not exist")
        );
        orderEntity.setStatus(orderStatus);
    }
}
