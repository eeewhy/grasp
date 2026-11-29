package com.example.grasp.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import com.example.grasp.domain.Episode;
import com.example.grasp.domain.FailureType;

public interface EpisodeRepository extends JpaRepository<Episode, Long> {
    // 첨부 삭제 전 확인 (A)
    boolean existsByVideoId(Long attachmentId);
    
	List<Episode> findByRunIdAndEpisodeNoIn(Long runId, Collection<Integer> episodeNos);
    List<Episode> findByRunIdOrderByEpisodeNo(Long runId);
    List<Episode> findByRunIdAndSuccessOrderByEpisodeNo(Long runId, boolean success);
    Optional<Episode> findByRunIdAndEpisodeNo(Long runId, Integer episodeNo);

    /** 실패 회차 중 첫 번째 영상 (비교 화면의 대표 영상) */
    Optional<Episode> findFirstByRunIdAndSuccessFalseAndVideoIsNotNullOrderByEpisodeNo(Long runId);

    /** 실험 하나의 집계: 전체 회차, 성공 수, 평균 단계 수, 평균 보상 */
    @Query("select count(e) as total, "
         + "sum(case when e.success = true then 1 else 0 end) as successCount, "
         + "avg(e.steps) as avgSteps, avg(e.rewardSum) as avgReward "
         + "from Episode e where e.run.id = :runId")
    SummaryRow summarize(@Param("runId") Long runId);

    /** 실험 하나의 실패 유형별 건수 */
    @Query("select e.failureType as failureType, count(e) as count from Episode e "
         + "where e.run.id = :runId and e.success = false and e.failureType is not null "
         + "group by e.failureType")
    List<FailureCountRow> countFailures(@Param("runId") Long runId);

    /** 대시보드: 내 모든 (보관 안 된) 실험의 회차 합계 */
    @Query("select count(e) as total, "
         + "sum(case when e.success = true then 1 else 0 end) as successCount, "
         + "avg(e.steps) as avgSteps, avg(e.rewardSum) as avgReward "
         + "from Episode e where e.run.owner.id = :ownerId and e.run.archived = false")
    SummaryRow summarizeByOwner(@Param("ownerId") Long ownerId);

    interface SummaryRow {
        Long getTotal();
        Long getSuccessCount();
        Double getAvgSteps();
        Double getAvgReward();
    }

    interface FailureCountRow {
        FailureType getFailureType();
        Long getCount();
    }
}
