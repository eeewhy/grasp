package com.example.grasp.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

import java.util.EnumMap;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import com.example.grasp.domain.FailureType;
import com.example.grasp.domain.Method;
import com.example.grasp.domain.Run;
import com.example.grasp.domain.RunKind;
import com.example.grasp.dto.comparison.ComparisonResponse;
import com.example.grasp.dto.result.RunSummaryResponse;
import com.example.grasp.exception.BadRequestException;
import com.example.grasp.repository.EpisodeRepository;
import com.example.grasp.testsupport.RunTestDataBuilder;

/**
 * 실행 비교 핵심 기능(조건 불일치 경고)에 대한 단위 테스트.
 * RunService/RunResultService/EpisodeRepository는 Mockito로 대체하고,
 * Run 객체는 RunTestDataBuilder로 만든다.
 */
@ExtendWith(MockitoExtension.class)
class ComparisonServiceTest {

    @Mock
    private RunService runService;
    @Mock
    private RunResultService runResultService;
    @Mock
    private EpisodeRepository episodeRepository;

    private ComparisonService comparisonService;

    @BeforeEach
    void setUp() {
        comparisonService = new ComparisonService(runService, runResultService, episodeRepository);
        lenient().when(episodeRepository.findFirstByRunIdAndSuccessFalseAndVideoIsNotNullOrderByEpisodeNo(any()))
                .thenReturn(Optional.empty());
        lenient().when(runResultService.summarize(any())).thenReturn(emptySummary());
    }

    @Test
    void 조건이_모두_같으면_comparable_true() {
        Run runA = RunTestDataBuilder.aRun().build();
        Run runB = RunTestDataBuilder.aRun().build();
        when(runService.requireOwnedRun(1L, 99L)).thenReturn(runA);
        when(runService.requireOwnedRun(2L, 99L)).thenReturn(runB);

        ComparisonResponse result = comparisonService.compare(1L, 2L, 99L);

        assertThat(result.comparable()).isTrue();
        assertThat(result.mismatches()).isEmpty();
    }

    @Test
    void evalSet이_다르면_mismatch에_담기고_comparable_false() {
        Run runA = RunTestDataBuilder.aRun().evalSet("set-A").build();
        Run runB = RunTestDataBuilder.aRun().evalSet("set-B").build();
        when(runService.requireOwnedRun(1L, 99L)).thenReturn(runA);
        when(runService.requireOwnedRun(2L, 99L)).thenReturn(runB);

        ComparisonResponse result = comparisonService.compare(1L, 2L, 99L);

        assertThat(result.comparable()).isFalse();
        assertThat(result.mismatches())
                .extracting(ComparisonResponse.Mismatch::field)
                .contains("evalSet");
    }

    @Test
    void 한쪽이_TRAIN이면_EVAL_불일치로_comparable_false() {
        Run runA = RunTestDataBuilder.aRun().kind(RunKind.EVAL).build();
        Run runB = RunTestDataBuilder.aRun().kind(RunKind.TRAIN).build();
        when(runService.requireOwnedRun(1L, 99L)).thenReturn(runA);
        when(runService.requireOwnedRun(2L, 99L)).thenReturn(runB);

        ComparisonResponse result = comparisonService.compare(1L, 2L, 99L);

        assertThat(result.comparable()).isFalse();
    }

    @Test
    void 같은_run을_비교하면_예외() {
        assertThatThrownBy(() -> comparisonService.compare(1L, 1L, 99L))
                .isInstanceOf(BadRequestException.class);
    }

    private static RunSummaryResponse emptySummary() {
        return new RunSummaryResponse(0L, 0L, 0L, 0.0, null, null, new EnumMap<>(FailureType.class));
    }
}
