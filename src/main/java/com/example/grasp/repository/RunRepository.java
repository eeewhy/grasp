package com.example.grasp.repository;

import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import com.example.grasp.domain.Run;

public interface RunRepository extends JpaRepository<Run, Long> {
    List<Run> findByOwnerIdAndArchived(Long ownerId, boolean archived, Sort sort);
    boolean existsByModelId(Long modelId);
}