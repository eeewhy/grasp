package com.example.grasp.controller;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import com.example.grasp.dto.result.DashboardResponse;
import com.example.grasp.dto.result.RunSummaryResponse;
import com.example.grasp.security.AuthUser;
import com.example.grasp.service.RunResultService;
import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
public class RunResultController {

    private final RunResultService runResultService;

    /** 실험 결과 요약 */
    @GetMapping("/api/runs/{runId}/summary")
    public RunSummaryResponse summary(@PathVariable("runId") Long runId,
                                      @AuthenticationPrincipal AuthUser user) {
        return runResultService.summary(runId, user.id());
    }

    /** 대시보드 */
    @GetMapping("/api/dashboard")
    public DashboardResponse dashboard(@AuthenticationPrincipal AuthUser user) {
        return runResultService.dashboard(user.id());
    }
}
