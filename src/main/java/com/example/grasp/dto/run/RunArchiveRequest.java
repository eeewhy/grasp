package com.example.grasp.dto.run;

import jakarta.validation.constraints.NotNull;

/** PUT /api/runs/{id}/archived 요청: 보관 상태를 그 값으로 바꾼다 (true=보관, false=복원) */
public record RunArchiveRequest(
        @NotNull(message = "보관 여부(archived)를 지정하세요.")
        Boolean archived) {
}
