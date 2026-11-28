package com.example.grasp.dto.comparison;

import java.util.List;
import com.example.grasp.domain.Method;
import com.example.grasp.domain.RunKind;
import com.example.grasp.dto.result.RunSummaryResponse;

/** GET /api/comparisons?runA=&runB= 응답 */
public record ComparisonResponse(
        RunSide runA,
        RunSide runB,
        boolean comparable,
        List<Mismatch> mismatches) {

    public record RunSide(
            Long id, String name, RunKind kind, Method method,
            String evalSet, String initialPose, String envVersion, Integer seed,
            RunSummaryResponse summary,
            Long representativeVideoId) {
    }

    /** 조건이 다른 항목 (화면에 "직접 비교 주의"로 표시) */
    public record Mismatch(String field, String runA, String runB) {
    }
}
