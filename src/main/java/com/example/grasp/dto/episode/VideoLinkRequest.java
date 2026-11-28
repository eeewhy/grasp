package com.example.grasp.dto.episode;

import jakarta.validation.constraints.NotNull;

/** PATCH /api/runs/{runId}/episodes/{episodeNo} 요청 본문 */
public record VideoLinkRequest(
        @NotNull(message = "videoAttachmentId가 필요합니다.")
        Long videoAttachmentId) {
}
