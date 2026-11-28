package com.example.grasp.dto.result;

import java.util.Map;
import com.example.grasp.domain.FailureType;

/** GET /api/runs/{runId}/summary 응답 */
public record RunSummaryResponse(
        Long runId,
        long totalEpisodes,
        long successCount,
        double successRate,
        Double avgSteps,
        Double avgReward,
        Map<FailureType, Long> failureCounts) {
}
