package com.example.grasp.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import com.example.grasp.domain.PolicyModel;

public interface PolicyModelRepository extends JpaRepository<PolicyModel, Long> {
    List<PolicyModel> findByOwnerIdOrderByUploadedAtDesc(Long ownerId);
}