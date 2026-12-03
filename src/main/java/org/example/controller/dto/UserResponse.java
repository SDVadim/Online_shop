package org.example.controller.dto;

import lombok.Builder;
import org.example.repository.Entities.UserEntity;

@Builder
public record UserResponse(
    String name,
    String email
) {}
