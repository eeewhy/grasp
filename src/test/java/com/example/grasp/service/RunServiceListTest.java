package com.example.grasp.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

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
import com.example.grasp.domain.Run;
import com.example.grasp.domain.RunKind;
import com.example.grasp.dto.PagedResult;
import com.example.grasp.dto.run.RunResponse;
import com.example.grasp.repository.PolicyModelRepository;
import com.example.grasp.repository.RunRepository;
import com.example.grasp.repository.UserRepository;
import com.example.grasp.testsupport.RunTestDataBuilder;
import tools.jackson.databind.ObjectMapper;

/**
 * 실험 목록 조회(필터 조합 · 페이징)의 단위 테스트.
 *
 * <p>종류 필터와 이름 검색은 **DB에서** 걸러야 한다 — 화면에서 현재 페이지만 걸러내면
 * 다음 페이지에 있는 실험이 검색에서 빠지고 전체 건수도 어긋난다. 그래서 조합마다
 * "어떤 쿼리를 골랐는지"와 "Pageable을 어떻게 만들었는지"를 고정한다.
 */
@ExtendWith(MockitoExtension.class)
class RunServiceListTest {

    private static final long USER_ID = 99L;
    private static final Sort NEWEST_FIRST = Sort.by(Sort.Direction.DESC, "createdAt");

    @Mock private RunRepository runRepository;
    @Mock private UserRepository userRepository;
    @Mock private PolicyModelRepository policyModelRepository;
    @Mock private ObjectMapper objectMapper;

    private RunService runService;

    @BeforeEach
    void setUp() {
        runService = new RunService(runRepository, userRepository, policyModelRepository, objectMapper);
    }

    @Test
    void 필터가_없으면_소유자_보관여부만으로_조회한다() {
        when(runRepository.findByOwnerIdAndArchived(eq(USER_ID), eq(false), any(Pageable.class)))
                .thenReturn(onePage());

        PagedResult<RunResponse> result = runService.list(USER_ID, false, null, null, null, null);

        assertThat(result.items()).hasSize(1);
        assertThat(result.total()).isEqualTo(1);
    }

    @Test
    void 종류만_주면_kind_조건_쿼리를_쓴다() {
        when(runRepository.findByOwnerIdAndArchivedAndKind(eq(USER_ID), eq(false), eq(RunKind.EVAL),
                any(Pageable.class))).thenReturn(onePage());

        runService.list(USER_ID, false, RunKind.EVAL, null, null, null);

        verify(runRepository).findByOwnerIdAndArchivedAndKind(eq(USER_ID), eq(false),
                eq(RunKind.EVAL), any(Pageable.class));
    }

    @Test
    void 이름만_주면_이름_검색_쿼리를_쓴다() {
        when(runRepository.findByOwnerIdAndArchivedAndNameContainingIgnoreCase(eq(USER_ID), eq(false),
                eq("fixture"), any(Pageable.class))).thenReturn(onePage());

        runService.list(USER_ID, false, null, "fixture", null, null);

        verify(runRepository).findByOwnerIdAndArchivedAndNameContainingIgnoreCase(eq(USER_ID),
                eq(false), eq("fixture"), any(Pageable.class));
    }

    @Test
    void 종류와_이름을_같이_주면_두_조건_쿼리를_쓴다() {
        when(runRepository.findByOwnerIdAndArchivedAndKindAndNameContainingIgnoreCase(eq(USER_ID),
                eq(false), eq(RunKind.EVAL), eq("fixture"), any(Pageable.class))).thenReturn(onePage());

        runService.list(USER_ID, false, RunKind.EVAL, "fixture", null, null);

        verify(runRepository).findByOwnerIdAndArchivedAndKindAndNameContainingIgnoreCase(eq(USER_ID),
                eq(false), eq(RunKind.EVAL), eq("fixture"), any(Pageable.class));
    }

    @Test
    void 공백만_있는_검색어는_검색하지_않는다() {
        when(runRepository.findByOwnerIdAndArchived(eq(USER_ID), eq(false), any(Pageable.class)))
                .thenReturn(onePage());

        runService.list(USER_ID, false, null, "   ", null, null);

        verify(runRepository).findByOwnerIdAndArchived(eq(USER_ID), eq(false), any(Pageable.class));
    }

    @Test
    void 검색어_앞뒤_공백은_잘라서_보낸다() {
        when(runRepository.findByOwnerIdAndArchivedAndNameContainingIgnoreCase(eq(USER_ID), eq(false),
                eq("fixture"), any(Pageable.class))).thenReturn(onePage());

        runService.list(USER_ID, false, null, "  fixture  ", null, null);

        verify(runRepository).findByOwnerIdAndArchivedAndNameContainingIgnoreCase(eq(USER_ID),
                eq(false), eq("fixture"), any(Pageable.class));
    }

    @Test
    void page와_size가_없으면_전체를_생성일_내림차순으로_조회한다() {
        when(runRepository.findByOwnerIdAndArchived(eq(USER_ID), eq(false), any(Pageable.class)))
                .thenReturn(onePage());

        runService.list(USER_ID, false, null, null, null, null);

        Pageable used = capturePageable();
        assertThat(used.isUnpaged()).isTrue();
        assertThat(used.getSort()).isEqualTo(NEWEST_FIRST);
    }

    @Test
    void page와_size를_주면_그_페이지만_같은_정렬로_조회한다() {
        // 전체 25개 중 마지막(3번째) 페이지는 5개다. PageImpl은 내용 수와 전체 수가
        // 어긋나면 전체 수를 내용 기준으로 다시 계산하므로 실제 페이지 모양대로 만든다.
        when(runRepository.findByOwnerIdAndArchived(eq(USER_ID), eq(false), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(aRun(), aRun(), aRun(), aRun(), aRun()),
                        PageRequest.of(2, 10), 25));

        PagedResult<RunResponse> result = runService.list(USER_ID, false, null, null, 2, 10);

        Pageable used = capturePageable();
        assertThat(used.isPaged()).isTrue();
        assertThat(used.getPageNumber()).isEqualTo(2);
        assertThat(used.getPageSize()).isEqualTo(10);
        assertThat(used.getSort()).isEqualTo(NEWEST_FIRST);
        assertThat(result.items()).hasSize(5);           // 마지막 페이지에 남은 5개
        assertThat(result.total()).isEqualTo(25);        // 전체 건수는 페이지 크기와 무관
    }

    @Test
    void page만_주고_size를_빼면_전체_조회로_떨어진다() {
        when(runRepository.findByOwnerIdAndArchived(eq(USER_ID), eq(false), any(Pageable.class)))
                .thenReturn(onePage());

        runService.list(USER_ID, false, null, null, 3, null);

        assertThat(capturePageable().isUnpaged()).isTrue();
    }

    private Pageable capturePageable() {
        ArgumentCaptor<Pageable> captor = ArgumentCaptor.forClass(Pageable.class);
        verify(runRepository).findByOwnerIdAndArchived(eq(USER_ID), eq(false), captor.capture());
        return captor.getValue();
    }

    private static Page<Run> onePage() {
        return new PageImpl<>(List.of(aRun()));
    }

    private static Run aRun() {
        return RunTestDataBuilder.aRun().build();
    }
}
