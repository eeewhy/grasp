package com.example.grasp.dto.result;

import java.time.LocalDateTime;
import java.util.List;
import com.example.grasp.domain.Method;
import com.example.grasp.domain.RunKind;
import com.example.grasp.domain.RunStatus;

/** GET /api/dashboard 응답 */
public record DashboardResponse(
        long runCount,
        long collectingCount,
        long totalEpisodes,
        double overallSuccessRate,
        List<RecentRun> recentRuns) {

    public record RecentRun(
            Long id, String name, RunKind kind, Method method, RunStatus status,
            long totalEpisodes, double successRate, LocalDateTime createdAt) {
    }
}
