package com.example.grasp.service;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.example.grasp.domain.FailureType;
import com.example.grasp.domain.Run;
import com.example.grasp.domain.RunStatus;
import com.example.grasp.dto.result.DashboardResponse;
import com.example.grasp.dto.result.RunSummaryResponse;
import com.example.grasp.repository.EpisodeRepository;
import com.example.grasp.repository.EpisodeRepository.SummaryRow;
import com.example.grasp.repository.RunRepository;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class RunResultService {

    private final EpisodeRepository episodeRepository;
    private final RunRepository runRepository;
    private final RunService runService;

    /** GET /api/runs/{runId}/summary */
    @Transactional(readOnly = true)
    public RunSummaryResponse summary(Long runId, Long userId) {
        runService.requireOwnedRun(runId, userId);
        return summarize(runId);
    }

    /** 소유권 확인이 끝난 실험의 집계 (비교 서비스도 사용) */
    @Transactional(readOnly = true)
    public RunSummaryResponse summarize(Long runId) {
        SummaryRow row = episodeRepository.summarize(runId);
        long total = nz(row.getTotal());
        long success = nz(row.getSuccessCount());

        Map<FailureType, Long> failures = new EnumMap<>(FailureType.class);
        for (FailureType t : FailureType.values()) {
            failures.put(t, 0L);                       // 0건인 유형도 화면 차트에 보이도록
        }
        episodeRepository.countFailures(runId)
                .forEach(r -> failures.put(r.getFailureType(), r.getCount()));

        return new RunSummaryResponse(runId, total, success, rate(success, total),
                round(row.getAvgSteps()), round(row.getAvgReward()), failures);
    }

    /** GET /api/dashboard */
    @Transactional(readOnly = true)
    public DashboardResponse dashboard(Long userId) {
        SummaryRow all = episodeRepository.summarizeByOwner(userId);
        long total = nz(all.getTotal());
        long success = nz(all.getSuccessCount());

        List<Run> recent = runRepository.findTop5ByOwnerIdAndArchivedFalseOrderByCreatedAtDesc(userId);
        List<DashboardResponse.RecentRun> recentRuns = recent.stream().map(run -> {
            RunSummaryResponse s = summarize(run.getId());
            return new DashboardResponse.RecentRun(run.getId(), run.getName(), run.getKind(),
                    run.getMethod(), run.getStatus(), s.totalEpisodes(), s.successRate(),
                    run.getCreatedAt());
        }).toList();

        return new DashboardResponse(
                runRepository.countByOwnerIdAndArchivedFalse(userId),
                runRepository.countByOwnerIdAndStatusAndArchivedFalse(userId, RunStatus.COLLECTING),
                total, rate(success, total), recentRuns);
    }

    private static long nz(Long v) {
        return v == null ? 0L : v;
    }

    private static double rate(long success, long total) {
        return total == 0 ? 0.0 : Math.round(success * 1000.0 / total) / 1000.0;
    }

    private static Double round(Double v) {
        return v == null ? null : Math.round(v * 100.0) / 100.0;
    }
}
