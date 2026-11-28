package com.example.grasp.controller;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import com.example.grasp.dto.comparison.ComparisonResponse;
import com.example.grasp.security.AuthUser;
import com.example.grasp.service.ComparisonService;
import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
public class ComparisonController {

    private final ComparisonService comparisonService;

    /** 두 실험 비교: GET /api/comparisons?runA=7&runB=8 */
    @GetMapping("/api/comparisons")
    public ComparisonResponse compare(@RequestParam("runA") Long runA,
                                      @RequestParam("runB") Long runB,
                                      @AuthenticationPrincipal AuthUser user) {
        return comparisonService.compare(runA, runB, user.id());
    }
}
