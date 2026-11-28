package com.example.grasp.service;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.example.grasp.domain.Run;
import com.example.grasp.domain.RunKind;
import com.example.grasp.dto.comparison.ComparisonResponse;
import com.example.grasp.dto.comparison.ComparisonResponse.Mismatch;
import com.example.grasp.dto.comparison.ComparisonResponse.RunSide;
import com.example.grasp.exception.BadRequestException;
import com.example.grasp.repository.EpisodeRepository;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class ComparisonService {

    private final RunService runService;
    private final RunResultService runResultService;
    private final EpisodeRepository episodeRepository;

    /**
     * 두 실험의 집계와 조건 일치 여부.
     * 평가 위치·초기 자세·환경 버전·시드가 같고 둘 다 평가(EVAL) 실행이어야 comparable=true.
     */
    @Transactional(readOnly = true)
    public ComparisonResponse compare(Long runAId, Long runBId, Long userId) {
        if (runAId.equals(runBId)) {
            throw new BadRequestException("SAME_RUN", "서로 다른 두 실험을 골라 주세요.");
        }
        Run a = runService.requireOwnedRun(runAId, userId);
        Run b = runService.requireOwnedRun(runBId, userId);

        List<Mismatch> mismatches = new ArrayList<>();
        check(mismatches, "kind", a.getKind(), b.getKind());
        check(mismatches, "evalSet", a.getEvalSet(), b.getEvalSet());
        check(mismatches, "initialPose", a.getInitialPose(), b.getInitialPose());
        check(mismatches, "envVersion", a.getEnvVersion(), b.getEnvVersion());
        check(mismatches, "seed", a.getSeed(), b.getSeed());
        if (a.getKind() != RunKind.EVAL || b.getKind() != RunKind.EVAL) {
            mismatches.add(new Mismatch("kind", "EVAL이어야 함", a.getKind() + " / " + b.getKind()));
        }

        return new ComparisonResponse(side(a), side(b), mismatches.isEmpty(), mismatches);
    }

    private RunSide side(Run run) {
        Long videoId = episodeRepository
                .findFirstByRunIdAndSuccessFalseAndVideoIsNotNullOrderByEpisodeNo(run.getId())
                .map(e -> e.getVideo().getId())
                .orElse(null);
        return new RunSide(run.getId(), run.getName(), run.getKind(), run.getMethod(),
                run.getEvalSet(), run.getInitialPose(), run.getEnvVersion(), run.getSeed(),
                runResultService.summarize(run.getId()), videoId);
    }

    private static void check(List<Mismatch> list, String field, Object a, Object b) {
        if (!Objects.equals(a, b)) {
            list.add(new Mismatch(field, String.valueOf(a), String.valueOf(b)));
        }
    }
}
