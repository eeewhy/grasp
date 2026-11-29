package com.example.grasp.dto.model;

import java.time.LocalDateTime;
import java.util.List;
import com.example.grasp.domain.PolicyModel;

/** 모델 응답. usedByRunIds: 이 모델로 평가한 실험 id 목록 */
public record ModelResponse(
        Long id, String version, String description, String originalName,
        Long size, String sha256, Long sourceRunId, LocalDateTime uploadedAt,
        List<Long> usedByRunIds) {

    public static ModelResponse from(PolicyModel m, List<Long> usedByRunIds) {
        return new ModelResponse(
                m.getId(), m.getVersion(), m.getDescription(), m.getOriginalName(),
                m.getSize(), m.getSha256(),
                m.getSourceRun() == null ? null : m.getSourceRun().getId(),
                m.getUploadedAt(), usedByRunIds);
    }
}