package com.example.grasp.export;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.context.MessageSource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.example.grasp.dto.PagedResult;
import com.example.grasp.dto.episode.EpisodeListResponse;
import com.example.grasp.dto.episode.EpisodeResponse;
import com.example.grasp.dto.result.RunSummaryResponse;
import com.example.grasp.dto.run.RunResponse;
import com.example.grasp.service.EpisodeService;
import com.example.grasp.service.RunResultService;
import com.example.grasp.service.RunService;
import lombok.RequiredArgsConstructor;

/**
 * 실험·회차 데이터를 CSV로 내보낸다 (Excel에서 바로 열 수 있는 UTF-8 BOM CSV).
 *
 * <p>소유권 검사는 기존 서비스(`RunService`, `EpisodeService`)를 그대로 거치므로
 * 남의 실험을 CSV로 빼내는 경로가 생기지 않는다.
 *
 * <p>머리글은 요청 언어(한국어/영어)로 번역한다 — `messages.properties`의 `csv.*` 키.
 */
@Service
@RequiredArgsConstructor
public class ExportService {

    private final RunService runService;
    private final RunResultService runResultService;
    private final EpisodeService episodeService;
    private final MessageSource messageSource;

    /** 내 실험 목록 + 실험별 집계 */
    @Transactional(readOnly = true)
    public String runsCsv(Long userId, boolean archived, Locale locale) {
        PagedResult<RunResponse> runs = runService.list(userId, archived, null, null, null, null);
        List<Long> ids = runs.items().stream().map(RunResponse::id).toList();
        Map<Long, RunSummaryResponse> summaries = runResultService.summarizeAll(ids);

        CsvWriter csv = new CsvWriter().row(
                header("csv.run.id", locale), header("csv.run.name", locale),
                header("csv.run.kind", locale), header("csv.run.method", locale),
                header("csv.run.seed", locale), header("csv.run.evalSet", locale),
                header("csv.run.initialPose", locale), header("csv.run.envVersion", locale),
                header("csv.run.codeVersion", locale), header("csv.run.source", locale),
                header("csv.run.status", locale), header("csv.run.archived", locale),
                header("csv.run.totalEpisodes", locale), header("csv.run.successCount", locale),
                header("csv.run.successRate", locale), header("csv.run.avgSteps", locale),
                header("csv.run.avgReward", locale), header("csv.run.createdAt", locale),
                header("csv.run.description", locale));

        for (RunResponse run : runs.items()) {
            RunSummaryResponse s = summaries.get(run.id());
            csv.row(run.id(), run.name(), run.kind(), run.method(), run.seed(),
                    run.evalSet(), run.initialPose(), run.envVersion(), run.codeVersion(),
                    run.source(), run.status(), run.archived(),
                    s == null ? 0 : s.totalEpisodes(),
                    s == null ? 0 : s.successCount(),
                    s == null ? null : percent(s.successRate()),
                    s == null ? null : round(s.avgSteps()),
                    s == null ? null : round(s.avgReward()),
                    run.createdAt(), run.description());
        }
        return csv.text();
    }

    /** 실험 하나의 회차 전체 */
    @Transactional(readOnly = true)
    public String episodesCsv(Long runId, Long userId, Locale locale) {
        EpisodeListResponse episodes = episodeService.list(runId, null, null, null, null, userId);

        CsvWriter csv = new CsvWriter().row(
                header("csv.episode.runId", locale), header("csv.episode.episodeNo", locale),
                header("csv.episode.success", locale), header("csv.episode.failureType", locale),
                header("csv.episode.rewardSum", locale), header("csv.episode.steps", locale),
                header("csv.episode.startPos", locale), header("csv.episode.videoId", locale),
                header("csv.episode.recordedAt", locale));

        for (EpisodeResponse e : episodes.items()) {
            csv.row(runId, e.episodeNo(), e.success(), e.failureType(),
                    e.rewardSum(), e.steps(), e.startPos(), e.videoAttachmentId(), e.recordedAt());
        }
        return csv.text();
    }

    private String header(String key, Locale locale) {
        return messageSource.getMessage(key, null, key, locale);
    }

    /** 성공률은 0~1 대신 보기 쉬운 백분율로 (소수 첫째 자리) */
    private static Double percent(double rate) {
        return Math.round(rate * 1000) / 10.0;
    }

    private static Double round(Double value) {
        return value == null ? null : Math.round(value * 100) / 100.0;
    }
}
