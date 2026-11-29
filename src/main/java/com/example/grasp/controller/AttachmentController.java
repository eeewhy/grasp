package com.example.grasp.controller;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import com.example.grasp.domain.Attachment;
import com.example.grasp.domain.AttachmentKind;
import com.example.grasp.dto.attachment.AttachmentResponse;
import com.example.grasp.security.AuthUser;
import com.example.grasp.service.AttachmentService;
import com.example.grasp.storage.FileStorageService;
import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
public class AttachmentController {

    private final AttachmentService attachmentService;
    private final FileStorageService fileStorageService;

    /** 실험의 첨부 목록: GET /api/runs/7/attachments?kind=VIDEO */
    @GetMapping("/api/runs/{runId}/attachments")
    public List<AttachmentResponse> list(@PathVariable("runId") Long runId,
                                         @RequestParam(name = "kind", required = false) AttachmentKind kind,
                                         @AuthenticationPrincipal AuthUser user) {
        return attachmentService.list(runId, kind, user.id());
    }

    /** 업로드 (multipart/form-data): file, kind */
    @PostMapping(value = "/api/runs/{runId}/attachments", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<AttachmentResponse> upload(@PathVariable("runId") Long runId,
                                                     @RequestPart("file") MultipartFile file,
                                                     @RequestParam(name = "kind", required = false) AttachmentKind kind,
                                                     @AuthenticationPrincipal AuthUser user) {
        AttachmentResponse res = attachmentService.upload(runId, kind, file, user.id());
        return ResponseEntity.created(URI.create("/api/attachments/" + res.attachmentId())).body(res);
    }

    /** 다운로드·영상 재생: 영상은 브라우저에서 바로 재생(inline), 나머지는 다운로드(attachment) */
    @GetMapping("/api/attachments/{attachmentId}/file")
    public ResponseEntity<Resource> download(@PathVariable("attachmentId") Long attachmentId,
                                             @AuthenticationPrincipal AuthUser user) {
        Attachment att = attachmentService.requireOwnedAttachment(attachmentId, user.id());
        Resource file = fileStorageService.load(att.getStorageKey());
        ContentDisposition disposition = (att.getKind() == AttachmentKind.VIDEO
                ? ContentDisposition.inline() : ContentDisposition.attachment())
                .filename(att.getOriginalName(), StandardCharsets.UTF_8).build();
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(att.getContentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .body(file);
    }

    @DeleteMapping("/api/attachments/{attachmentId}")
    public ResponseEntity<Void> delete(@PathVariable("attachmentId") Long attachmentId,
                                       @AuthenticationPrincipal AuthUser user) {
        attachmentService.delete(attachmentId, user.id());
        return ResponseEntity.noContent().build();
    }
}