package com.example.grasp.dto.run;

import java.time.LocalDateTime;
import com.example.grasp.domain.Method;
import com.example.grasp.domain.Run;
import com.example.grasp.domain.RunKind;
import com.example.grasp.domain.RunSource;
import com.example.grasp.domain.RunStatus;

/** 실험 응답 */
public record RunResponse(
        Long id, String name, String description,
        RunKind kind, Method method, Integer seed,
        String evalSet, String initialPose, String envVersion, String codeVersion,
        Long modelId, String configJson,
        RunSource source, RunStatus status, boolean archived,
        LocalDateTime createdAt, LocalDateTime updatedAt) {

    public static RunResponse from(Run r) {
        return new RunResponse(
                r.getId(), r.getName(), r.getDescription(),
                r.getKind(), r.getMethod(), r.getSeed(),
                r.getEvalSet(), r.getInitialPose(), r.getEnvVersion(), r.getCodeVersion(),
                r.getModel() == null ? null : r.getModel().getId(), r.getConfigJson(),
                r.getSource(), r.getStatus(), r.isArchived(),
                r.getCreatedAt(), r.getUpdatedAt());
    }
}