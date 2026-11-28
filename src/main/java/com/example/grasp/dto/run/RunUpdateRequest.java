package com.example.grasp.dto.run;

import jakarta.validation.constraints.Size;

/** PATCH /api/runs/{id} 요청: 이름과 설명만 바꿀 수 있다 (실험 조건은 재현성 때문에 수정 불가) */
public record RunUpdateRequest(
        @Size(min = 1, max = 100, message = "실험 이름은 1~100자여야 합니다.")
        String name,

        @Size(max = 500, message = "설명은 500자 이하여야 합니다.")
        String description) {
}