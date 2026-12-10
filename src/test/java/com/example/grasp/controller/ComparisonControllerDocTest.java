package com.example.grasp.controller;

import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.restdocs.mockmvc.MockMvcRestDocumentation.document;
import static org.springframework.restdocs.operation.preprocess.Preprocessors.preprocessResponse;
import static org.springframework.restdocs.operation.preprocess.Preprocessors.prettyPrint;
import static org.springframework.restdocs.payload.PayloadDocumentation.fieldWithPath;
import static org.springframework.restdocs.payload.PayloadDocumentation.responseFields;
import static org.springframework.restdocs.request.RequestDocumentation.parameterWithName;
import static org.springframework.restdocs.request.RequestDocumentation.queryParameters;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.restdocs.test.autoconfigure.AutoConfigureRestDocs;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.cache.CacheManager;
import org.springframework.context.annotation.Import;
import org.springframework.restdocs.payload.FieldDescriptor;
import org.springframework.restdocs.payload.JsonFieldType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.example.grasp.config.SecurityConfig;
import com.example.grasp.domain.FailureType;
import com.example.grasp.domain.Method;
import com.example.grasp.domain.Role;
import com.example.grasp.domain.RunKind;
import com.example.grasp.dto.comparison.ComparisonResponse;
import com.example.grasp.dto.comparison.ComparisonResponse.RunSide;
import com.example.grasp.dto.result.RunSummaryResponse;
import com.example.grasp.exception.BadRequestException;
import com.example.grasp.security.AuthUser;
import com.example.grasp.service.ApiTokenService;
import com.example.grasp.service.ComparisonService;

@WebMvcTest(ComparisonController.class)
@AutoConfigureRestDocs
@Import(SecurityConfig.class)
@MockitoBean(types = {ApiTokenService.class, CacheManager.class})
class ComparisonControllerDocTest {

    private static final String PATH = "/api/comparisons";
    private static final AuthUser MEMBER = new AuthUser(99L, "member@example.test", "unused", Role.MEMBER);

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private ComparisonService comparisonService;

    @Test
    void documentsSuccessfulComparison() throws Exception {
        var fixed = new RunSide(7L, "Fixed baseline", RunKind.EVAL, Method.FIXED,
                "compare-v1", "neutral", "fixture-v1", 42,
                new RunSummaryResponse(7L, 30, 24, 0.8, 84.0, 0.6, Map.of(FailureType.TIMEOUT, 6L)), 101L);
        var ppo = new RunSide(8L, "PPO policy", RunKind.EVAL, Method.PPO,
                "compare-v1", "neutral", "fixture-v1", 42,
                new RunSummaryResponse(8L, 30, 27, 0.9, 71.0, 0.8, Map.of(FailureType.DROP, 3L)), null);
        when(comparisonService.compare(7L, 8L, MEMBER.id()))
                .thenReturn(new ComparisonResponse(fixed, ppo, true, List.of()));

        mockMvc.perform(get(PATH).queryParam("runA", "7").queryParam("runB", "8").with(user(MEMBER)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.runA.id").value(7))
                .andExpect(jsonPath("$.runB.id").value(8))
                .andExpect(jsonPath("$.comparable").value(true))
                .andExpect(jsonPath("$.mismatches").isEmpty())
                .andDo(document("comparisons-get", preprocessResponse(prettyPrint()),
                        queryParameters(
                                parameterWithName("runA").description("ID of the first run"),
                                parameterWithName("runB").description("ID of the second run")),
                        responseFields(
                                fieldWithPath("runA").description("First run and its summary"),
                                fieldWithPath("runB").description("Second run and its summary"),
                                fieldWithPath("comparable").description("Whether both are evaluation runs with matching conditions"),
                                fieldWithPath("mismatches").description("Differences in comparison conditions. Empty when comparable."),
                                fieldWithPath("mismatches[].field").type(JsonFieldType.STRING)
                                        .description("Name of the differing condition").optional(),
                                fieldWithPath("mismatches[].runA").type(JsonFieldType.STRING)
                                        .description("First run's value for the condition").optional(),
                                fieldWithPath("mismatches[].runB").type(JsonFieldType.STRING)
                                        .description("Second run's value for the condition").optional())
                                .andWithPrefix("runA.", runFields())
                                .andWithPrefix("runB.", runFields())));
    }

    @Test
    void documentsSameRunError() throws Exception {
        when(comparisonService.compare(7L, 7L, MEMBER.id()))
                .thenThrow(new BadRequestException("SAME_RUN", "서로 다른 두 실험을 골라 주세요."));

        mockMvc.perform(get(PATH).queryParam("runA", "7").queryParam("runB", "7").with(user(MEMBER)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("SAME_RUN"))
                .andDo(document("comparisons-get-same-run", preprocessResponse(prettyPrint()),
                        responseFields(
                                fieldWithPath("title").description("Short description of the HTTP error"),
                                fieldWithPath("status").description("HTTP status code"),
                                fieldWithPath("detail").description("Explanation of the error"),
                                fieldWithPath("code").description("Application error code"))));
    }

    @Test
    void documentsUnauthenticatedRequest() throws Exception {
        mockMvc.perform(get(PATH).queryParam("runA", "7").queryParam("runB", "8"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"))
                .andDo(document("comparisons-get-unauthorized", preprocessResponse(prettyPrint()),
                        responseFields(
                                fieldWithPath("status").description("HTTP status code"),
                                fieldWithPath("code").description("Application error code"),
                                fieldWithPath("detail").description("Explanation of the error"))));
        verifyNoInteractions(comparisonService);
    }

    private static FieldDescriptor[] runFields() {
        return new FieldDescriptor[] {
                fieldWithPath("id").description("Run ID"),
                fieldWithPath("name").description("Run name"),
                fieldWithPath("kind").description("Run kind, such as EVAL or TRAIN"),
                fieldWithPath("method").description("Method used by the run (FIXED or PPO)"),
                fieldWithPath("evalSet").type("String or null").description("Evaluation set"),
                fieldWithPath("initialPose").type("String or null").description("Initial pose"),
                fieldWithPath("envVersion").type("String or null").description("Environment version"),
                fieldWithPath("seed").type("Number or null").description("Random seed"),
                fieldWithPath("summary").description("Episode statistics for the run"),
                fieldWithPath("summary.runId").description("Run ID associated with the summary"),
                fieldWithPath("summary.totalEpisodes").description("Number of recorded episodes"),
                fieldWithPath("summary.successCount").description("Number of successful episodes"),
                fieldWithPath("summary.successRate").description("Fraction of episodes that succeeded, from 0 to 1"),
                fieldWithPath("summary.avgSteps").type("Number or null").description("Average steps per episode"),
                fieldWithPath("summary.avgReward").type("Number or null").description("Average reward per episode"),
                fieldWithPath("summary.failureCounts").description("Counts keyed by failure type. May be empty."),
                fieldWithPath("summary.failureCounts.*").type(JsonFieldType.NUMBER)
                        .description("Episode count for the failure type").optional(),
                fieldWithPath("representativeVideoId").type("Number or null")
                        .description("ID of the representative video, when available")
        };
    }
}
