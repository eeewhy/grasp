package com.example.grasp.dto.run;

import java.util.Map;
import com.example.grasp.domain.Method;
import com.example.grasp.domain.RunKind;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** POST /api/runs 요청 */
public record RunCreateRequest(
        @NotBlank(message = "실험 이름을 입력하세요.")
        @Size(max = 100, message = "실험 이름은 100자 이하여야 합니다.")
        String name,

        @Size(max = 500, message = "설명은 500자 이하여야 합니다.")
        String description,

        @NotNull(message = "실험 종류(TRAIN/EVAL)를 선택하세요.")
        RunKind kind,

        @NotNull(message = "방법(PPO/FIXED)을 선택하세요.")
        Method method,

        @NotNull(message = "seed를 입력하세요.")
        Integer seed,

        @NotBlank(message = "평가 세트를 입력하세요.")
        String evalSet,

        @NotBlank(message = "초기 자세를 입력하세요.")
        String initialPose,

        @NotBlank(message = "환경 버전을 입력하세요.")
        String envVersion,

        String codeVersion,

        Long modelId,

        Map<String, Object> config) {
}