package com.example.grasp.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.example.grasp.domain.Run;
import com.example.grasp.exception.ForbiddenException;
import com.example.grasp.exception.NotFoundException;
import com.example.grasp.repository.RunRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * 실험 서비스 (A 담당).
 * 지금은 B가 쓰는 소유권 검사만 들어 있고, 실험 CRUD는 A가 3단계에서 이 클래스에 추가한다.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class RunService {

    private final RunRepository runRepository;

    /** 실험이 없으면 404, 다른 사람 실험이면 403 */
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
}
