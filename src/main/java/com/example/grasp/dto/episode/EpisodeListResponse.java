package com.example.grasp.dto.episode;

import java.util.List;

public record EpisodeListResponse(Long runId, int total, List<EpisodeResponse> items) {
}
