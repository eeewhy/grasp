package com.example.grasp.dto.attachment;

import java.time.LocalDateTime;
import com.example.grasp.domain.Attachment;
import com.example.grasp.domain.AttachmentKind;

/** 첨부 응답 */
public record AttachmentResponse(
        Long attachmentId, Long runId, AttachmentKind kind,
        String originalName, String contentType, Long size, LocalDateTime uploadedAt) {

    public static AttachmentResponse from(Attachment a) {
        return new AttachmentResponse(
                a.getId(), a.getRun().getId(), a.getKind(),
                a.getOriginalName(), a.getContentType(), a.getSize(), a.getUploadedAt());
    }
}