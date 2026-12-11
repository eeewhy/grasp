package com.example.grasp.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import com.example.grasp.domain.FailureType;
import com.example.grasp.dto.episode.EpisodeBatchRequest;
import com.example.grasp.dto.episode.EpisodeBatchResult;
import com.example.grasp.dto.episode.EpisodeListResponse;
import com.example.grasp.dto.episode.EpisodeResponse;
import com.example.grasp.dto.episode.VideoLinkRequest;
import com.example.grasp.security.AuthUser;
import com.example.grasp.service.EpisodeService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/runs/{runId}/episodes")
@RequiredArgsConstructor
@Validated
public class EpisodeController {

    private final EpisodeService episodeService;

    /** 회차 묶음 수집: 새로 저장한 게 있으면 201, 전부 동일 재전송이면 200 */
    @PostMapping
    public ResponseEntity<EpisodeBatchResult> ingest(
            @PathVariable("runId") Long runId,
            @Valid @RequestBody EpisodeBatchRequest req,
            @AuthenticationPrincipal AuthUser user) {
        EpisodeBatchResult result = episodeService.ingest(runId, req, user.id());
        HttpStatus status = result.created() > 0 ? HttpStatus.CREATED : HttpStatus.OK;
        return ResponseEntity.status(status).body(result);
    }

    /**
     * 회차 목록: {@code ?success=false&failureType=DROP} 으로 필터.
     * {@code ?page=0&size=50} 을 주면 그 페이지만, 안 주면 전체를 돌려준다.
     */
    @GetMapping
    public EpisodeListResponse list(
            @PathVariable("runId") Long runId,
            @RequestParam(name = "success", required = false) Boolean success,
            @RequestParam(name = "failureType", required = false) FailureType failureType,
            @RequestParam(name = "page", required = false) @Min(0) Integer page,
            @RequestParam(name = "size", required = false) @Min(1) @Max(500) Integer size,
            @AuthenticationPrincipal AuthUser user) {
        return episodeService.list(runId, success, failureType, page, size, user.id());
    }

    /** 회차 하나 (리플레이) */
    @GetMapping("/{episodeNo}")
    public EpisodeResponse get(
            @PathVariable("runId") Long runId,
            @PathVariable("episodeNo") Integer episodeNo,
            @AuthenticationPrincipal AuthUser user) {
        return episodeService.get(runId, episodeNo, user.id());
    }

    /** 실패 영상 연결 */
    @PatchMapping("/{episodeNo}")
    public EpisodeResponse linkVideo(
            @PathVariable("runId") Long runId,
            @PathVariable("episodeNo") Integer episodeNo,
            @Valid @RequestBody VideoLinkRequest req,
            @AuthenticationPrincipal AuthUser user) {
        return episodeService.linkVideo(runId, episodeNo, req.videoAttachmentId(), user.id());
    }
}
