package com.example.grasp.service;

import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import com.example.grasp.domain.Attachment;
import com.example.grasp.domain.AttachmentKind;
import com.example.grasp.domain.Run;
import com.example.grasp.dto.attachment.AttachmentResponse;
import com.example.grasp.exception.BadRequestException;
import com.example.grasp.exception.ConflictException;
import com.example.grasp.exception.ForbiddenException;
import com.example.grasp.exception.NotFoundException;
import com.example.grasp.repository.AttachmentRepository;
import com.example.grasp.repository.EpisodeRepository;
import com.example.grasp.storage.FileStorageService;
import com.example.grasp.storage.StoredFile;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/** 실험 첨부 파일(영상·로그·설정) 서비스 (A 담당) */
@Slf4j
@Service
@RequiredArgsConstructor
public class AttachmentService {

    /** 종류별 허용 확장자 */
    private static final Map<AttachmentKind, Set<String>> ALLOWED_EXT = Map.of(
            AttachmentKind.VIDEO, Set.of("mp4", "webm"),
            AttachmentKind.LOG, Set.of("txt", "log", "json"),
            AttachmentKind.CONFIG, Set.of("json", "yaml", "yml"));

    /** 확장자별 Content-Type (클라이언트가 보낸 값은 믿지 않고 서버가 정한다) */
    private static final Map<String, String> CONTENT_TYPES = Map.of(
            "mp4", "video/mp4", "webm", "video/webm",
            "txt", "text/plain", "log", "text/plain",
            "json", "application/json", "yaml", "application/yaml", "yml", "application/yaml");

    private final AttachmentRepository attachmentRepository;
    private final EpisodeRepository episodeRepository;
    private final RunService runService;
    private final FileStorageService fileStorageService;

    /** 첨부가 없으면 404, 첨부가 속한 실험이 다른 사람 것이면 403 (B도 영상 연결에 사용) */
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

    /** 실험의 첨부 목록 (kind가 null이면 전체) */
    @Transactional(readOnly = true)
    public List<AttachmentResponse> list(Long runId, AttachmentKind kind, Long userId) {
        runService.requireOwnedRun(runId, userId);
        List<Attachment> list = kind == null
                ? attachmentRepository.findByRunIdOrderByUploadedAtDesc(runId)
                : attachmentRepository.findByRunIdAndKindOrderByUploadedAtDesc(runId, kind);
        return list.stream().map(AttachmentResponse::from).toList();
    }

    /** 업로드: 파일 저장 → DB 저장. DB 저장이 실패하면 저장한 파일을 지운다 */
    @Transactional
    public AttachmentResponse upload(Long runId, AttachmentKind kind, MultipartFile file, Long userId) {
        if (kind == null) {
            throw new BadRequestException("KIND_REQUIRED", "첨부 종류(VIDEO/LOG/CONFIG)를 선택하세요.");
        }
        Run run = runService.requireOwnedRun(runId, userId);
        StoredFile stored = fileStorageService.store(file, ALLOWED_EXT.get(kind));
        String ext = FileStorageService.extensionOf(stored.storageKey());
        try {
            Attachment saved = attachmentRepository.save(Attachment.builder()
                    .run(run)
                    .kind(kind)
                    .originalName(file.getOriginalFilename())
                    .storageKey(stored.storageKey())
                    .contentType(CONTENT_TYPES.getOrDefault(ext, "application/octet-stream"))
                    .size(stored.size())
                    .build());
            log.info("attachment uploaded attachmentId={} runId={} kind={}", saved.getId(), runId, kind);
            return AttachmentResponse.from(saved);
        } catch (RuntimeException e) {
            fileStorageService.delete(stored.storageKey());
            throw e;
        }
    }

    /** 회차 영상으로 연결돼 있으면 409 */
    @Transactional
    public void delete(Long attachmentId, Long userId) {
        Attachment att = requireOwnedAttachment(attachmentId, userId);
        if (episodeRepository.existsByVideoId(attachmentId)) {
            throw new ConflictException("ATTACHMENT_IN_USE", attachmentId);
        }
        attachmentRepository.delete(att);
        fileStorageService.delete(att.getStorageKey());
        log.info("attachment deleted attachmentId={} userId={}", attachmentId, userId);
    }
}