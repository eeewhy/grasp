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
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import com.example.grasp.domain.PolicyModel;
import com.example.grasp.dto.model.ModelResponse;
import com.example.grasp.dto.model.ModelUpdateRequest;
import com.example.grasp.security.AuthUser;
import com.example.grasp.service.PolicyModelService;
import com.example.grasp.storage.FileStorageService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/models")
@RequiredArgsConstructor
public class ModelController {

    private final PolicyModelService policyModelService;
    private final FileStorageService fileStorageService;

    @GetMapping
    public List<ModelResponse> list(@AuthenticationPrincipal AuthUser user) {
        return policyModelService.list(user.id());
    }

    /** 업로드 (multipart/form-data): file, version, description, sourceRunId */
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ModelResponse> upload(
            @RequestPart("file") MultipartFile file,
            @RequestParam(name = "version", required = false) String version,
            @RequestParam(name = "description", required = false) String description,
            @RequestParam(name = "sourceRunId", required = false) Long sourceRunId,
            @AuthenticationPrincipal AuthUser user) {
        ModelResponse res = policyModelService.upload(file, version, description, sourceRunId, user.id());
        return ResponseEntity.created(URI.create("/api/models/" + res.id())).body(res);
    }

    @GetMapping("/{modelId}")
    public ModelResponse get(@PathVariable("modelId") Long modelId,
                             @AuthenticationPrincipal AuthUser user) {
        return policyModelService.get(modelId, user.id());
    }

    @PatchMapping("/{modelId}")
    public ModelResponse update(@PathVariable("modelId") Long modelId,
                                @Valid @RequestBody ModelUpdateRequest req,
                                @AuthenticationPrincipal AuthUser user) {
        return policyModelService.updateDescription(modelId, req.description(), user.id());
    }

    /** 다운로드: 원래 파일 이름으로 내려준다 */
    @GetMapping("/{modelId}/file")
    public ResponseEntity<Resource> download(@PathVariable("modelId") Long modelId,
                                             @AuthenticationPrincipal AuthUser user) {
        PolicyModel model = policyModelService.requireOwnedModel(modelId, user.id());
        Resource file = fileStorageService.load(model.getStorageKey());
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(model.getOriginalName(), StandardCharsets.UTF_8).build().toString())
                .body(file);
    }

    @DeleteMapping("/{modelId}")
    public ResponseEntity<Void> delete(@PathVariable("modelId") Long modelId,
                                       @AuthenticationPrincipal AuthUser user) {
        policyModelService.delete(modelId, user.id());
        return ResponseEntity.noContent().build();
    }
}