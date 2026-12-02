package org.example.repository;

import org.example.repository.Entities.OrderEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface OrdersRepository extends JpaRepository<OrderEntity, Long> {
    Optional<OrderEntity> findByUserIdAndId(Long userId, Long id);

    List<OrderEntity> findByUserId(Long user_id);
}
