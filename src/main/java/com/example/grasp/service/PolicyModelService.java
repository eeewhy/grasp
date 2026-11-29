package com.example.grasp.service;

import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import com.example.grasp.domain.PolicyModel;
import com.example.grasp.domain.Run;
import com.example.grasp.dto.model.ModelResponse;
import com.example.grasp.exception.BadRequestException;
import com.example.grasp.exception.ConflictException;
import com.example.grasp.exception.ForbiddenException;
import com.example.grasp.exception.NotFoundException;
import com.example.grasp.repository.PolicyModelRepository;
import com.example.grasp.repository.RunRepository;
import com.example.grasp.repository.UserRepository;
import com.example.grasp.storage.FileStorageService;
import com.example.grasp.storage.StoredFile;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/** 학습된 정책 모델(.onnx) 서비스 (A 담당) */
@Slf4j
@Service
@RequiredArgsConstructor
public class PolicyModelService {

    private static final Set<String> MODEL_EXT = Set.of("onnx");

    private final PolicyModelRepository policyModelRepository;
    private final RunRepository runRepository;
    private final UserRepository userRepository;
    private final RunService runService;
    private final FileStorageService fileStorageService;

    /** 모델이 없으면 404, 다른 사람 모델이면 403 */
    @Transactional(readOnly = true)
    public PolicyModel requireOwnedModel(Long modelId, Long userId) {
        PolicyModel model = policyModelRepository.findById(modelId)
                .orElseThrow(() -> new NotFoundException("MODEL_NOT_FOUND", modelId));
        if (!model.isOwnedBy(userId)) {
            log.warn("forbidden model access modelId={} userId={}", modelId, userId);
            throw new ForbiddenException("MODEL_FORBIDDEN", modelId);
        }
        return model;
    }

    @Transactional(readOnly = true)
    public List<ModelResponse> list(Long userId) {
        return policyModelRepository.findByOwnerIdOrderByUploadedAtDesc(userId).stream()
                .map(m -> ModelResponse.from(m, usedBy(m.getId())))
                .toList();
    }

    @Transactional(readOnly = true)
    public ModelResponse get(Long modelId, Long userId) {
        return ModelResponse.from(requireOwnedModel(modelId, userId), usedBy(modelId));
    }

    /** 업로드: 파일 저장 → DB 저장. DB 저장이 실패하면 저장한 파일을 지운다 */
    @Transactional
    public ModelResponse upload(MultipartFile file, String version, String description,
                                Long sourceRunId, Long userId) {
        if (version == null || version.isBlank()) {
            throw new BadRequestException("VERSION_REQUIRED", "모델 버전을 입력하세요.");
        }
        Run sourceRun = sourceRunId == null ? null : runService.requireOwnedRun(sourceRunId, userId);

        StoredFile stored = fileStorageService.store(file, MODEL_EXT);
        try {
            PolicyModel saved = policyModelRepository.save(PolicyModel.builder()
                    .owner(userRepository.getReferenceById(userId))
                    .sourceRun(sourceRun)
                    .version(version.trim())
                    .description(description)
                    .originalName(file.getOriginalFilename())
                    .storageKey(stored.storageKey())
                    .size(stored.size())
                    .sha256(stored.sha256())
                    .build());
            log.info("model uploaded modelId={} userId={} version={}", saved.getId(), userId, saved.getVersion());
            return ModelResponse.from(saved, List.of());
        } catch (RuntimeException e) {
            fileStorageService.delete(stored.storageKey());
            throw e;
        }
    }

    @Transactional
    public ModelResponse updateDescription(Long modelId, String description, Long userId) {
        PolicyModel model = requireOwnedModel(modelId, userId);
        model.changeDescription(description);
        return ModelResponse.from(model, usedBy(modelId));
    }

    /** 평가 실험에서 쓰고 있으면 409 */
    @Transactional
    public void delete(Long modelId, Long userId) {
        PolicyModel model = requireOwnedModel(modelId, userId);
        if (runRepository.existsByModelId(modelId)) {
            throw new ConflictException("MODEL_IN_USE", modelId);
        }
        policyModelRepository.delete(model);
        fileStorageService.delete(model.getStorageKey());
        log.info("model deleted modelId={} userId={}", modelId, userId);
    }

    private List<Long> usedBy(Long modelId) {
        return runRepository.findByModelIdOrderByCreatedAtDesc(modelId).stream()
                .map(Run::getId)
                .toList();
    }
}