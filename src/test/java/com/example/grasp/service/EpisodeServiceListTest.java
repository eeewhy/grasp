package com.example.grasp.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import com.example.grasp.domain.Episode;
import com.example.grasp.domain.FailureType;
import com.example.grasp.domain.Run;
import com.example.grasp.dto.episode.EpisodeListResponse;
import com.example.grasp.repository.EpisodeRepository;
import com.example.grasp.testsupport.RunTestDataBuilder;

/**
 * 회차 목록 조회(필터 조합 · 페이징)의 단위 테스트.
 *
 * <p>page/size를 **안 주면 예전처럼 전체**를 돌려줘야 한다 — 보상 추이 차트와
 * Python 수집기가 전체 목록을 기대하기 때문이다. 주면 그 페이지와 함께
 * 전체 건수·페이지 수가 응답에 담겨야 한다.
 */
@ExtendWith(MockitoExtension.class)
class EpisodeServiceListTest {

    private static final long RUN_ID = 7L;
    private static final long USER_ID = 99L;

    @Mock private EpisodeRepository episodeRepository;
    @Mock private RunService runService;
    @Mock private AttachmentService attachmentService;

    private EpisodeService episodeService;

    @BeforeEach
    void setUp() {
        episodeService = new EpisodeService(episodeRepository, runService, attachmentService);
    }

    @Test
    void 페이징을_안_주면_전체를_돌려주고_페이지_정보는_비운다() {
        when(episodeRepository.findByRunId(eq(RUN_ID), any(Pageable.class)))
                .thenReturn(page(episode(1), episode(2)));

        EpisodeListResponse result = episodeService.list(RUN_ID, null, null, null, null, USER_ID);

        assertThat(result.items()).hasSize(2);
        assertThat(result.total()).isEqualTo(2);
        assertThat(result.page()).isNull();
        assertThat(result.size()).isNull();
        assertThat(result.totalPages()).isNull();
        assertThat(capturePageable().isUnpaged()).isTrue();
    }

    @Test
    void 페이징을_주면_그_페이지와_전체_건수_페이지_수를_함께_돌려준다() {
        // 전체 36개를 25개씩 나누면 2페이지에 11개가 남는다 (실제 화면에서 확인한 모양).
        // PageImpl은 내용 수와 전체 수가 어긋나면 전체 수를 다시 계산하므로 그대로 맞춘다.
        when(episodeRepository.findByRunId(eq(RUN_ID), any(Pageable.class)))
                .thenReturn(new PageImpl<>(secondPageOf36(), PageRequest.of(1, 25), 36));

        EpisodeListResponse result = episodeService.list(RUN_ID, null, null, 1, 25, USER_ID);

        assertThat(result.items()).hasSize(11);
        assertThat(result.total()).isEqualTo(36);        // 페이지가 아니라 전체 건수
        assertThat(result.page()).isEqualTo(1);
        assertThat(result.size()).isEqualTo(25);
        assertThat(result.totalPages()).isEqualTo(2);
    }

    @Test
    void 회차는_항상_번호_순으로_조회한다() {
        when(episodeRepository.findByRunId(eq(RUN_ID), any(Pageable.class))).thenReturn(page(episode(1)));

        episodeService.list(RUN_ID, null, null, 0, 10, USER_ID);

        assertThat(capturePageable().getSort()).isEqualTo(Sort.by("episodeNo"));
    }

    @Test
    void 성공여부만_주면_success_조건_쿼리를_쓴다() {
        when(episodeRepository.findByRunIdAndSuccess(eq(RUN_ID), eq(false), any(Pageable.class)))
                .thenReturn(page(episode(3)));

        episodeService.list(RUN_ID, false, null, null, null, USER_ID);

        verify(episodeRepository).findByRunIdAndSuccess(eq(RUN_ID), eq(false), any(Pageable.class));
    }

    @Test
    void 실패유형만_주면_failureType_조건_쿼리를_쓴다() {
        when(episodeRepository.findByRunIdAndFailureType(eq(RUN_ID), eq(FailureType.DROP),
                any(Pageable.class))).thenReturn(page(episode(4)));

        episodeService.list(RUN_ID, null, FailureType.DROP, null, null, USER_ID);

        verify(episodeRepository).findByRunIdAndFailureType(eq(RUN_ID), eq(FailureType.DROP),
                any(Pageable.class));
    }

    @Test
    void 성공여부와_실패유형을_같이_주면_두_조건_쿼리를_쓴다() {
        when(episodeRepository.findByRunIdAndSuccessAndFailureType(eq(RUN_ID), eq(false),
                eq(FailureType.TIMEOUT), any(Pageable.class))).thenReturn(page(episode(5)));

        episodeService.list(RUN_ID, false, FailureType.TIMEOUT, null, null, USER_ID);

        verify(episodeRepository).findByRunIdAndSuccessAndFailureType(eq(RUN_ID), eq(false),
                eq(FailureType.TIMEOUT), any(Pageable.class));
    }

    @Test
    void 조회_전에_실험_소유권을_확인한다() {
        when(episodeRepository.findByRunId(eq(RUN_ID), any(Pageable.class))).thenReturn(page(episode(1)));

        episodeService.list(RUN_ID, null, null, null, null, USER_ID);

        verify(runService).requireOwnedRun(RUN_ID, USER_ID);
    }

    private Pageable capturePageable() {
        ArgumentCaptor<Pageable> captor = ArgumentCaptor.forClass(Pageable.class);
        verify(episodeRepository).findByRunId(eq(RUN_ID), captor.capture());
        return captor.getValue();
    }

    /** 전체 36개 중 2페이지(26~36번) */
    private static List<Episode> secondPageOf36() {
        return java.util.stream.IntStream.rangeClosed(26, 36)
                .mapToObj(EpisodeServiceListTest::episode)
                .toList();
    }

    private static Page<Episode> page(Episode... episodes) {
        return new PageImpl<>(List.of(episodes));
    }

    private static Episode episode(int no) {
        Run run = RunTestDataBuilder.aRun().build();
        return Episode.of(run, no, "0.0,0.5,0.0", true, null, 1.5, 100, LocalDateTime.now());
    }
}
