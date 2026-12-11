package com.example.grasp.repository;

import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import com.example.grasp.domain.Run;
import com.example.grasp.domain.RunKind;
import com.example.grasp.domain.RunStatus;

public interface RunRepository extends JpaRepository<Run, Long> {
    List<Run> findByOwnerIdAndArchived(Long ownerId, boolean archived, Sort sort);

    // 목록 페이징. kind 필터를 메모리가 아니라 DB에서 거른다 (페이지 수가 맞아야 하므로).
    Page<Run> findByOwnerIdAndArchived(Long ownerId, boolean archived, Pageable pageable);
    Page<Run> findByOwnerIdAndArchivedAndKind(Long ownerId, boolean archived, RunKind kind, Pageable pageable);
    Page<Run> findByOwnerIdAndArchivedAndNameContainingIgnoreCase(Long ownerId, boolean archived, String name,
                                                                 Pageable pageable);
    Page<Run> findByOwnerIdAndArchivedAndKindAndNameContainingIgnoreCase(Long ownerId, boolean archived, RunKind kind,
                                                                        String name, Pageable pageable);
    boolean existsByModelId(Long modelId);
    List<Run> findByModelIdOrderByCreatedAtDesc(Long modelId);

    /** 관리자 화면: 회원별 실험 수를 한 번에 (회원마다 count 쿼리를 날리지 않도록) */
    @Query("select r.owner.id as ownerId, count(r) as count from Run r group by r.owner.id")
    List<OwnerCountRow> countGroupByOwner();

    interface OwnerCountRow {
        Long getOwnerId();
        Long getCount();
    }

    // 대시보드 (B)
    List<Run> findTop5ByOwnerIdAndArchivedFalseOrderByCreatedAtDesc(Long ownerId);
    long countByOwnerIdAndArchivedFalse(Long ownerId);
    long countByOwnerIdAndStatusAndArchivedFalse(Long ownerId, RunStatus status);
}
