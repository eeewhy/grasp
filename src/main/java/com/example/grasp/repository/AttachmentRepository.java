package com.example.grasp.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import com.example.grasp.domain.Attachment;
import com.example.grasp.domain.AttachmentKind;

public interface AttachmentRepository extends JpaRepository<Attachment, Long> {
    List<Attachment> findByRunIdOrderByUploadedAtDesc(Long runId);
    List<Attachment> findByRunIdAndKindOrderByUploadedAtDesc(Long runId, AttachmentKind kind);

    /** 관리자 화면: 업로드된 첨부 용량 합계 (바이트) */
    @Query("select coalesce(sum(a.size), 0) from Attachment a")
    long totalBytes();
}