package com.example.grasp.service;

import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.example.grasp.domain.Attachment;
import com.example.grasp.domain.AttachmentKind;
import com.example.grasp.domain.Episode;
import com.example.grasp.domain.FailureType;
import com.example.grasp.domain.Run;
import com.example.grasp.dto.episode.EpisodeBatchRequest;
import com.example.grasp.dto.episode.EpisodeBatchResult;
import com.example.grasp.dto.episode.EpisodeItem;
import com.example.grasp.dto.episode.EpisodeListResponse;
import com.example.grasp.dto.episode.EpisodeResponse;
import com.example.grasp.exception.BadRequestException;
import com.example.grasp.exception.ConflictException;
import com.example.grasp.exception.NotFoundException;
import com.example.grasp.repository.EpisodeRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
@RequiredArgsConstructor
public class EpisodeService {

    private final EpisodeRepository episodeRepository;
    private final RunService runService;
    private final AttachmentService attachmentService;

    /**
     * 회차 묶음 수집.
     * 새 회차는 저장, 같은 내용 재전송은 건너뜀, 같은 번호에 다른 내용이면 409.
     * 하나라도 실패하면 묶음 전체가 롤백된다.
     */
    @Transactional
    @CacheEvict(cacheNames = "runSummary", key = "#runId")
    public EpisodeBatchResult ingest(Long runId, EpisodeBatchRequest req, Long userId) {
        Run run = runService.requireOwnedRun(runId, userId);              // 404 / 403
        if (run.isArchived()) {
            throw new ConflictException("RUN_ARCHIVED", runId);
        }

        List<EpisodeItem> items = req.episodes();
        Set<Integer> numbers = new HashSet<>();
        for (EpisodeItem item : items) {
            if (!numbers.add(item.episodeNo())) {
                throw new BadRequestException("DUPLICATE_EPISODE_NO",
                        "같은 묶음 안에 episodeNo=" + item.episodeNo() + "가 두 번 있습니다.",
                        item.episodeNo());
            }
        }

        Map<Integer, Episode> existing = episodeRepository
                .findByRunIdAndEpisodeNoIn(runId, numbers).stream()
                .collect(Collectors.toMap(Episode::getEpisodeNo, Function.identity()));

        int created = 0;
        int skipped = 0;
        for (EpisodeItem item : items) {
            Episode old = existing.get(item.episodeNo());
            if (old == null) {
                episodeRepository.save(Episode.of(run, item.episodeNo(), item.startPos(),
                        item.success(), item.failureType(), item.rewardSum(), item.steps(),
                        item.recordedAt() != null ? item.recordedAt() : LocalDateTime.now()));
                created++;
            } else if (old.sameContent(item.startPos(), item.success(), item.failureType(),
                    item.rewardSum(), item.steps())) {
                skipped++;                                                // 동일 재전송
            } else {
                log.warn("episode conflict runId={} episodeNo={}", runId, item.episodeNo());
                // 메시지 번들(error.EPISODE_CONFLICT)이 회차 번호를 요청 언어로 문장에 넣는다.
                throw new ConflictException("EPISODE_CONFLICT", item.episodeNo());
            }
        }

        run.markCollecting();
        log.info("ingest runId={} received={} created={} skipped={}",
                runId, items.size(), created, skipped);
        return new EpisodeBatchResult(runId, items.size(), created, skipped);
    }

    /**
     * 회차 목록. success, failureType으로 거를 수 있고 page/size로 나눠 받을 수 있다.
     *
     * <p>필터는 전부 DB에서 처리한다 — 메모리에서 걸러내면 전체 건수와 페이지 수가 어긋난다.
     * page/size를 안 주면 예전처럼 전체를 한 번에 돌려준다.
     */
    @Transactional(readOnly = true)
    public EpisodeListResponse list(Long runId, Boolean success, FailureType failureType,
                                    Integer page, Integer size, Long userId) {
        runService.requireOwnedRun(runId, userId);
        Sort sort = Sort.by("episodeNo");
        Pageable pageable = (page == null || size == null)
                ? Pageable.unpaged(sort)
                : PageRequest.of(page, size, sort);

        Page<Episode> found;
        if (success == null && failureType == null) {
            found = episodeRepository.findByRunId(runId, pageable);
        } else if (failureType == null) {
            found = episodeRepository.findByRunIdAndSuccess(runId, success, pageable);
        } else if (success == null) {
            found = episodeRepository.findByRunIdAndFailureType(runId, failureType, pageable);
        } else {
            found = episodeRepository.findByRunIdAndSuccessAndFailureType(runId, success, failureType, pageable);
        }

        List<EpisodeResponse> items = found.map(EpisodeResponse::from).getContent();
        if (pageable.isUnpaged()) {
            return EpisodeListResponse.all(runId, items);
        }
        return new EpisodeListResponse(runId, (int) found.getTotalElements(), items,
                found.getNumber(), found.getSize(), found.getTotalPages());
    }

    /** 회차 하나 (리플레이 화면) */
    @Transactional(readOnly = true)
    public EpisodeResponse get(Long runId, Integer episodeNo, Long userId) {
        runService.requireOwnedRun(runId, userId);
        return EpisodeResponse.from(findEpisode(runId, episodeNo));
    }

    /** 실패 회차에 영상 첨부 연결 */
    @Transactional
    public EpisodeResponse linkVideo(Long runId, Integer episodeNo, Long attachmentId, Long userId) {
        runService.requireOwnedRun(runId, userId);
        Episode episode = findEpisode(runId, episodeNo);
        Attachment video = attachmentService.requireOwnedAttachment(attachmentId, userId);

        if (!video.getRun().getId().equals(runId) || video.getKind() != AttachmentKind.VIDEO) {
            throw new BadRequestException("VIDEO_NOT_IN_RUN",
                    "같은 실험에 올린 VIDEO 첨부만 연결할 수 있습니다.");
        }
        episode.linkVideo(video);
        log.info("video linked runId={} episodeNo={} attachmentId={}", runId, episodeNo, attachmentId);
        return EpisodeResponse.from(episode);
    }

    private Episode findEpisode(Long runId, Integer episodeNo) {
        return episodeRepository.findByRunIdAndEpisodeNo(runId, episodeNo)
                .orElseThrow(() -> new NotFoundException("EPISODE_NOT_FOUND", runId + "/" + episodeNo));
    }
}
