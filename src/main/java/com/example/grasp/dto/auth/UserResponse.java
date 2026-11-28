package com.example.grasp.dto.auth;

import com.example.grasp.domain.User;

public record UserResponse(Long id, String email, String nickname, String role) {

    public static UserResponse from(User u) {
        return new UserResponse(u.getId(), u.getEmail(), u.getNickname(), u.getRole().name());
    }
}
