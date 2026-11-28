package com.example.grasp.controller;

import java.net.URI;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import com.example.grasp.domain.RunKind;
import com.example.grasp.dto.run.RunCreateRequest;
import com.example.grasp.dto.run.RunResponse;
import com.example.grasp.dto.run.RunUpdateRequest;
import com.example.grasp.security.AuthUser;
import com.example.grasp.service.RunService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/runs")
@RequiredArgsConstructor
public class RunController {

    private final RunService runService;

    /** 내 실험 목록: GET /api/runs?archived=false&kind=EVAL */
    @GetMapping
    public List<RunResponse> list(
            @RequestParam(name = "archived", defaultValue = "false") boolean archived,
            @RequestParam(name = "kind", required = false) RunKind kind,
            @AuthenticationPrincipal AuthUser user) {
        return runService.list(user.id(), archived, kind);
    }

    /** 실험 등록: 201 Created + Location */
    @PostMapping
    public ResponseEntity<RunResponse> create(
            @Valid @RequestBody RunCreateRequest req,
            @AuthenticationPrincipal AuthUser user) {
        RunResponse res = runService.create(req, user.id());
        return ResponseEntity.created(URI.create("/api/runs/" + res.id())).body(res);
    }

    /** 실험 상세 */
    @GetMapping("/{runId}")
    public RunResponse get(@PathVariable("runId") Long runId,
                           @AuthenticationPrincipal AuthUser user) {
        return runService.get(runId, user.id());
    }

    /** 이름·설명 수정 */
    @PatchMapping("/{runId}")
    public RunResponse update(@PathVariable("runId") Long runId,
                              @Valid @RequestBody RunUpdateRequest req,
                              @AuthenticationPrincipal AuthUser user) {
        return runService.update(runId, req, user.id());
    }

    /** 삭제 = 보관 처리: 204 No Content */
    @DeleteMapping("/{runId}")
    public ResponseEntity<Void> archive(@PathVariable("runId") Long runId,
                                        @AuthenticationPrincipal AuthUser user) {
        runService.archive(runId, user.id());
        return ResponseEntity.noContent().build();
    }
}