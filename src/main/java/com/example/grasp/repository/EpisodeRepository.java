package com.example.grasp.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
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

    // 회차 목록 페이징. 필터 조합마다 파생 쿼리를 따로 둬서 null 파라미터 없이 처리한다.
    Page<Episode> findByRunId(Long runId, Pageable pageable);
    Page<Episode> findByRunIdAndSuccess(Long runId, boolean success, Pageable pageable);
    Page<Episode> findByRunIdAndFailureType(Long runId, FailureType failureType, Pageable pageable);
    Page<Episode> findByRunIdAndSuccessAndFailureType(Long runId, boolean success, FailureType failureType,
                                                      Pageable pageable);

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

    /**
     * 여러 run의 집계를 한 번에 조회 (대시보드 "최근 실험" N+1 방지).
     * run마다 summarize()를 반복 호출하는 대신 이 쿼리 하나로 묶어서 가져온다.
     */
    @Query("select e.run.id as runId, count(e) as total, "
         + "sum(case when e.success = true then 1 else 0 end) as successCount, "
         + "avg(e.steps) as avgSteps, avg(e.rewardSum) as avgReward "
         + "from Episode e where e.run.id in :runIds group by e.run.id")
    List<BatchSummaryRow> summarizeBatch(@Param("runIds") Collection<Long> runIds);

    /** 여러 run의 실패 유형별 건수를 한 번에 조회 (위와 같은 이유) */
    @Query("select e.run.id as runId, e.failureType as failureType, count(e) as count from Episode e "
         + "where e.run.id in :runIds and e.success = false and e.failureType is not null "
         + "group by e.run.id, e.failureType")
    List<BatchFailureCountRow> countFailuresBatch(@Param("runIds") Collection<Long> runIds);

    /** 관리자 화면: 회원별 회차 수 */
    @Query("select e.run.owner.id as ownerId, count(e) as count from Episode e group by e.run.owner.id")
    List<OwnerCountRow> countGroupByOwner();

    interface OwnerCountRow {
        Long getOwnerId();
        Long getCount();
    }

    interface SummaryRow {
        Long getTotal();
        Long getSuccessCount();
        Double getAvgSteps();
        Double getAvgReward();
    }

    interface BatchSummaryRow extends SummaryRow {
        Long getRunId();
    }

    interface FailureCountRow {
        FailureType getFailureType();
        Long getCount();
    }

    interface BatchFailureCountRow extends FailureCountRow {
        Long getRunId();
    }
}
