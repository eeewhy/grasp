package com.example.grasp.controller;

import java.net.URI;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import com.example.grasp.domain.RunKind;
import com.example.grasp.dto.PagedResult;
import com.example.grasp.dto.run.RunArchiveRequest;
import com.example.grasp.dto.run.RunCreateRequest;
import com.example.grasp.dto.run.RunResponse;
import com.example.grasp.dto.run.RunUpdateRequest;
import com.example.grasp.security.AuthUser;
import com.example.grasp.service.RunService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/runs")
@RequiredArgsConstructor
@Validated
public class RunController {

    private final RunService runService;

    /**
     * 내 실험 목록: GET /api/runs?archived=false&kind=EVAL
     *
     * <p>{@code name}으로 이름 부분 검색, {@code page}(0부터)와 {@code size}로 페이지를 받는다. 응답 본문은
     * 예전처럼 JSON 배열이고, 전체 건수는 {@code X-Total-Count} 헤더에 담는다 —
     * 기존 호출자(수집기 스크립트 등)가 그대로 동작하도록 본문 모양을 유지했다.
     */
    @GetMapping
    public ResponseEntity<List<RunResponse>> list(
            @RequestParam(name = "archived", defaultValue = "false") boolean archived,
            @RequestParam(name = "kind", required = false) RunKind kind,
            @RequestParam(name = "name", required = false) @Size(max = 100) String name,
            @RequestParam(name = "page", required = false) @Min(0) Integer page,
            @RequestParam(name = "size", required = false) @Min(1) @Max(200) Integer size,
            @AuthenticationPrincipal AuthUser user) {
        PagedResult<RunResponse> result = runService.list(user.id(), archived, kind, name, page, size);
        return ResponseEntity.ok()
                .header("X-Total-Count", String.valueOf(result.total()))
                .body(result.items());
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

    /**
     * 보관 상태 변경: PUT /api/runs/{runId}/archived  (본문 {"archived": false} 로 복원)
     * 같은 요청을 여러 번 보내도 결과가 같아서 PUT으로 두었다. DELETE는 보관의 단축 경로로 남긴다.
     */
    @PutMapping("/{runId}/archived")
    public RunResponse setArchived(@PathVariable("runId") Long runId,
                                   @Valid @RequestBody RunArchiveRequest req,
                                   @AuthenticationPrincipal AuthUser user) {
        return runService.setArchived(runId, req.archived(), user.id());
    }

    /** 삭제 = 보관 처리: 204 No Content */
    @DeleteMapping("/{runId}")
    public ResponseEntity<Void> archive(@PathVariable("runId") Long runId,
                                        @AuthenticationPrincipal AuthUser user) {
        runService.archive(runId, user.id());
        return ResponseEntity.noContent().build();
    }
}