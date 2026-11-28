package com.example.grasp.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.example.grasp.domain.Attachment;
import com.example.grasp.exception.ForbiddenException;
import com.example.grasp.exception.NotFoundException;
import com.example.grasp.repository.AttachmentRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * 첨부 서비스 (A 담당).
 * 지금은 B가 영상 연결에 쓰는 소유권 검사만 들어 있고, 업로드·다운로드는 A가 6단계에서 추가한다.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AttachmentService {

    private final AttachmentRepository attachmentRepository;

    /** 첨부가 없으면 404, 첨부가 속한 실험이 다른 사람 것이면 403 */
    @Transactional(readOnly = true)
    public Attachment requireOwnedAttachment(Long attachmentId, Long userId) {
        Attachment att = attachmentRepository.findById(attachmentId)
                .orElseThrow(() -> new NotFoundException("ATTACHMENT_NOT_FOUND", attachmentId));
        if (!att.getRun().isOwnedBy(userId)) {
            log.warn("forbidden attachment access attachmentId={} userId={}", attachmentId, userId);
            throw new ForbiddenException("ATTACHMENT_FORBIDDEN", attachmentId);
        }
        return att;
    }
}
