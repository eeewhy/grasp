package com.example.grasp.service;

import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.context.annotation.Lazy;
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
    /**
     * 자기 자신의 프록시 빈을 지연 주입받는다. summarize()의 @Cacheable은 Spring AOP 프록시를
     * 거쳐야 동작하는데, 같은 클래스 안에서 this.summarize(...)로 부르면 프록시를 안 거쳐 캐시가
     * 무시된다 (자기 호출 self-invocation 문제). self를 통해 호출해야 캐시가 실제로 적용된다.
     * 생성자 주입으로 하면 자기 자신을 생성하는 도중 자기 자신을 요구하는 순환 문제가 생겨서,
     * 생성이 끝난 뒤에 채워지는 필드 주입으로 둔다.
     */
    @Lazy
    @Autowired
    private RunResultService self;

    /** GET /api/runs/{runId}/summary */
    @Transactional(readOnly = true)
    public RunSummaryResponse summary(Long runId, Long userId) {
        runService.requireOwnedRun(runId, userId);
        return self.summarize(runId);
    }

    /**
     * 소유권 확인이 끝난 실험의 집계 (비교 서비스도 사용).
     * 같은 run을 여러 번 집계하는 호출(대시보드·비교)이 많아서 캐싱 대상으로 삼았다.
     * 캐시 무효화는 EpisodeService.ingest()와 RunService.archive()에서 한다.
     */
    @Transactional(readOnly = true)
    @Cacheable(cacheNames = "runSummary", key = "#runId")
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
        Map<Long, RunSummaryResponse> summaries = summarizeAll(recent.stream().map(Run::getId).toList());
        List<DashboardResponse.RecentRun> recentRuns = recent.stream().map(run -> {
            RunSummaryResponse s = summaries.get(run.getId());
            return new DashboardResponse.RecentRun(run.getId(), run.getName(), run.getKind(),
                    run.getMethod(), run.getStatus(), s.totalEpisodes(), s.successRate(),
                    run.getCreatedAt());
        }).toList();

        return new DashboardResponse(
                runRepository.countByOwnerIdAndArchivedFalse(userId),
                runRepository.countByOwnerIdAndStatusAndArchivedFalse(userId, RunStatus.COLLECTING),
                total, rate(success, total), recentRuns);
    }

    /**
     * 여러 run의 집계를 쿼리 2개로 한 번에 가져온다 (run마다 summarize()를 호출하던 N+1 방지).
     * dashboard()의 "최근 실험" 목록처럼 run이 여러 개일 때만 쓴다.
     */
    @Transactional(readOnly = true)
    public Map<Long, RunSummaryResponse> summarizeAll(List<Long> runIds) {
        if (runIds.isEmpty()) {
            return Map.of();
        }
        Map<Long, EpisodeRepository.BatchSummaryRow> rows = episodeRepository.summarizeBatch(runIds).stream()
                .collect(Collectors.toMap(EpisodeRepository.BatchSummaryRow::getRunId, r -> r));

        Map<Long, Map<FailureType, Long>> failuresByRun = new HashMap<>();
        for (Long id : runIds) {
            Map<FailureType, Long> defaults = new EnumMap<>(FailureType.class);
            for (FailureType t : FailureType.values()) {
                defaults.put(t, 0L);
            }
            failuresByRun.put(id, defaults);
        }
        episodeRepository.countFailuresBatch(runIds)
                .forEach(r -> failuresByRun.get(r.getRunId()).put(r.getFailureType(), r.getCount()));

        Map<Long, RunSummaryResponse> result = new HashMap<>();
        for (Long id : runIds) {
            EpisodeRepository.BatchSummaryRow row = rows.get(id);
            long total = row == null ? 0L : nz(row.getTotal());
            long success = row == null ? 0L : nz(row.getSuccessCount());
            result.put(id, new RunSummaryResponse(id, total, success, rate(success, total),
                    row == null ? null : round(row.getAvgSteps()),
                    row == null ? null : round(row.getAvgReward()),
                    failuresByRun.get(id)));
        }
        return result;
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
