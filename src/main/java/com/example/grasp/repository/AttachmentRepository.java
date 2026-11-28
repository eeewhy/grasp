package com.example.grasp.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import com.example.grasp.domain.Attachment;
import com.example.grasp.domain.AttachmentKind;

public interface AttachmentRepository extends JpaRepository<Attachment, Long> {
    List<Attachment> findByRunIdOrderByUploadedAtDesc(Long runId);
    List<Attachment> findByRunIdAndKindOrderByUploadedAtDesc(Long runId, AttachmentKind kind);
}