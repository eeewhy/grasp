package com.example.grasp.dto.episode;

import java.util.List;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

/** POST /api/runs/{runId}/episodes 요청 본문 */
public record EpisodeBatchRequest(
        @NotEmpty(message = "회차가 한 건 이상 필요합니다.")
        @Size(max = 500, message = "한 번에 500건까지 보낼 수 있습니다.")
        List<@Valid EpisodeItem> episodes) {
}
