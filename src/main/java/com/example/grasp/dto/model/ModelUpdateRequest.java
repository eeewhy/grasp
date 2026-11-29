package com.example.grasp.dto.model;

import jakarta.validation.constraints.Size;

/** PATCH /api/models/{id}: 설명만 수정 */
public record ModelUpdateRequest(
        @Size(max = 500, message = "설명은 500자 이하여야 합니다.")
        String description) {
}