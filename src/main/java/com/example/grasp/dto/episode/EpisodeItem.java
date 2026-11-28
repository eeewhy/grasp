package com.example.grasp.dto.episode;

import java.time.LocalDateTime;
import com.example.grasp.domain.FailureType;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

/** Unity 결과 JSON의 회차 한 건 */
public record EpisodeItem(
        @NotNull(message = "회차 번호가 필요합니다.")
        @Min(value = 1, message = "회차 번호는 1 이상이어야 합니다.")
        Integer episodeNo,

        @NotBlank(message = "시작 위치가 필요합니다.")
        String startPos,

        @NotNull(message = "성공 여부가 필요합니다.")
        Boolean success,

        FailureType failureType,

        @NotNull(message = "보상 합계가 필요합니다.")
        Double rewardSum,

        @NotNull(message = "단계 수가 필요합니다.")
        @Min(value = 1, message = "단계 수는 1 이상이어야 합니다.")
        Integer steps,

        LocalDateTime recordedAt) {

    /** 실패면 실패 유형이 꼭 있어야 하고, 성공이면 실패 유형이 없어야 한다 */
    @JsonIgnore
    @AssertTrue(message = "실패 회차에는 failureType이 필요하고, 성공 회차에는 없어야 합니다.")
    public boolean isFailureTypeConsistent() {
        if (success == null) return true;          // success 누락은 @NotNull이 잡는다
        return success ? failureType == null : failureType != null;
    }
}
