package com.example.grasp.dto.episode;

import java.time.LocalDateTime;
import com.example.grasp.domain.Episode;
import com.example.grasp.domain.FailureType;

public record EpisodeResponse(
        Integer episodeNo,
        String startPos,
        boolean success,
        FailureType failureType,
        Double rewardSum,
        Integer steps,
        Long videoAttachmentId,
        String videoUrl,
        LocalDateTime recordedAt) {

    public static EpisodeResponse from(Episode e) {
        Long videoId = e.getVideo() == null ? null : e.getVideo().getId();
        return new EpisodeResponse(
                e.getEpisodeNo(), e.getStartPos(), e.isSuccess(), e.getFailureType(),
                e.getRewardSum(), e.getSteps(),
                videoId, videoId == null ? null : "/api/attachments/" + videoId + "/file",
                e.getRecordedAt());
    }
}
