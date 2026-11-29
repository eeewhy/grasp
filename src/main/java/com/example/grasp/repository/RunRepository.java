package com.example.grasp.repository;

import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import com.example.grasp.domain.Run;
import com.example.grasp.domain.RunStatus;

public interface RunRepository extends JpaRepository<Run, Long> {
    List<Run> findByOwnerIdAndArchived(Long ownerId, boolean archived, Sort sort);
    boolean existsByModelId(Long modelId);
    List<Run> findByModelIdOrderByCreatedAtDesc(Long modelId);

    // 대시보드 (B)
    List<Run> findTop5ByOwnerIdAndArchivedFalseOrderByCreatedAtDesc(Long ownerId);
    long countByOwnerIdAndArchivedFalse(Long ownerId);
    long countByOwnerIdAndStatusAndArchivedFalse(Long ownerId, RunStatus status);
}
