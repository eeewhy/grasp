package com.example.grasp.admin;

import com.example.grasp.domain.Role;
import jakarta.validation.constraints.NotNull;

/** PUT /api/admin/users/{id}/role 요청 */
public record RoleChangeRequest(
        @NotNull(message = "권한(MEMBER/ADMIN)을 선택하세요.")
        Role role) {
}
