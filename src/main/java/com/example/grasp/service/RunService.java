package com.example.grasp.service;

import java.util.List;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.example.grasp.domain.PolicyModel;
import com.example.grasp.domain.Run;
import com.example.grasp.domain.RunKind;
import com.example.grasp.dto.PagedResult;
import com.example.grasp.dto.run.RunCreateRequest;
import com.example.grasp.dto.run.RunResponse;
import com.example.grasp.dto.run.RunUpdateRequest;
import com.example.grasp.exception.ForbiddenException;
import com.example.grasp.exception.NotFoundException;
import com.example.grasp.repository.PolicyModelRepository;
import com.example.grasp.repository.RunRepository;
import com.example.grasp.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import tools.jackson.databind.ObjectMapper;

/** 실험 서비스 (A 담당) */
@Slf4j
@Service
@RequiredArgsConstructor
public class RunService {

    private final RunRepository runRepository;
    private final UserRepository userRepository;
    private final PolicyModelRepository policyModelRepository;
    private final ObjectMapper objectMapper;

    /** 실험이 없으면 404, 다른 사람 실험이면 403 (B도 이 메서드를 쓴다) */
    @Transactional(readOnly = true)
    public Run requireOwnedRun(Long runId, Long userId) {
        Run run = runRepository.findById(runId)
                .orElseThrow(() -> new NotFoundException("RUN_NOT_FOUND", runId));
        if (!run.isOwnedBy(userId)) {
            log.warn("forbidden run access runId={} userId={}", runId, userId);
            throw new ForbiddenException("RUN_FORBIDDEN", runId);
        }
        return run;
    }

    /**
     * 내 실험 목록 (kind/name이 null이면 전체).
     *
     * <p>page/size를 주면 그 페이지만, 안 주면 전체를 돌려준다. 어느 쪽이든 total에는
     * 필터를 적용한 전체 건수가 담긴다. 이름 검색도 DB에서 처리한다 — 화면에서 현재
     * 페이지만 걸러내면 "다음 페이지에 있는 실험"이 검색에서 빠지기 때문이다.
     */
    @Transactional(readOnly = true)
    public PagedResult<RunResponse> list(Long userId, boolean archived, RunKind kind, String name,
                                         Integer page, Integer size) {
        Sort sort = Sort.by(Sort.Direction.DESC, "createdAt");
        Pageable pageable = (page == null || size == null)
                ? Pageable.unpaged(sort)
                : PageRequest.of(page, size, sort);
        String keyword = (name == null || name.isBlank()) ? null : name.trim();

        Page<Run> runs;
        if (kind == null && keyword == null) {
            runs = runRepository.findByOwnerIdAndArchived(userId, archived, pageable);
        } else if (keyword == null) {
            runs = runRepository.findByOwnerIdAndArchivedAndKind(userId, archived, kind, pageable);
        } else if (kind == null) {
            runs = runRepository.findByOwnerIdAndArchivedAndNameContainingIgnoreCase(
                    userId, archived, keyword, pageable);
        } else {
            runs = runRepository.findByOwnerIdAndArchivedAndKindAndNameContainingIgnoreCase(
                    userId, archived, kind, keyword, pageable);
        }
        return new PagedResult<>(runs.map(RunResponse::from).getContent(), runs.getTotalElements());
    }

    /** 실험 등록 */
    @Transactional
    public RunResponse create(RunCreateRequest req, Long userId) {
        PolicyModel model = null;
        if (req.modelId() != null) {
            model = policyModelRepository.findById(req.modelId())
                    .orElseThrow(() -> new NotFoundException("MODEL_NOT_FOUND", req.modelId()));
            if (!model.isOwnedBy(userId)) {
                throw new ForbiddenException("MODEL_FORBIDDEN", req.modelId());
            }
        }
        String configJson = req.config() == null ? null : objectMapper.writeValueAsString(req.config());

        Run run = Run.builder()
                .owner(userRepository.getReferenceById(userId))
                .model(model)
                .name(req.name().trim())
                .description(req.description())
                .kind(req.kind())
                .method(req.method())
                .seed(req.seed())
                .evalSet(req.evalSet().trim())
                .initialPose(req.initialPose().trim())
                .envVersion(req.envVersion().trim())
                .codeVersion(req.codeVersion())
                .configJson(configJson)
                .build();
        Run saved = runRepository.save(run);
        log.info("run created runId={} userId={} kind={}", saved.getId(), userId, saved.getKind());
        return RunResponse.from(saved);
    }

    /** 실험 상세 */
    @Transactional(readOnly = true)
    public RunResponse get(Long runId, Long userId) {
        return RunResponse.from(requireOwnedRun(runId, userId));
    }

    /** 이름·설명 수정 */
    @Transactional
    public RunResponse update(Long runId, RunUpdateRequest req, Long userId) {
        Run run = requireOwnedRun(runId, userId);
        String name = req.name() == null ? null : req.name().trim();
        run.rename(name, req.description());
        log.info("run updated runId={} userId={}", runId, userId);
        return RunResponse.from(run);
    }

    /** 삭제 = 보관 처리 (회차 기록은 남긴다) */
    @Transactional
    @CacheEvict(cacheNames = "runSummary", key = "#runId")
    public void archive(Long runId, Long userId) {
        Run run = requireOwnedRun(runId, userId);
        run.archive();
        log.info("run archived runId={} userId={}", runId, userId);
    }

    /** 보관 상태를 지정한 값으로 바꾼다 (true=보관, false=복원). 같은 값을 다시 보내도 결과가 같다. */
    @Transactional
    @CacheEvict(cacheNames = "runSummary", key = "#runId")
    public RunResponse setArchived(Long runId, boolean archived, Long userId) {
        Run run = requireOwnedRun(runId, userId);
        if (archived) {
            run.archive();
        } else {
            run.restore();
        }
        log.info("run archived={} runId={} userId={}", archived, runId, userId);
        return RunResponse.from(run);
    }
}