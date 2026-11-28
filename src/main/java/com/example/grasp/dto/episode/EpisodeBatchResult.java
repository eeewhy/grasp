package com.example.grasp.dto.episode;

/** 수집 결과: 받은 건수, 새로 저장한 건수, 동일 재전송이라 건너뛴 건수 */
public record EpisodeBatchResult(Long runId, int received, int created, int skipped) {
}
