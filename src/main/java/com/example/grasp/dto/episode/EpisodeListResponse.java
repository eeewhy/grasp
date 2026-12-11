package com.example.grasp.dto.episode;

import java.util.List;

/**
 * 회차 목록 응답.
 *
 * @param total 필터를 적용한 전체 회차 수 (페이지를 요청해도 전체 수가 들어온다)
 * @param items 요청한 페이지의 회차들 (page/size를 안 주면 전체)
 * @param page  요청한 페이지 번호. 페이징을 안 쓰면 null
 * @param size  페이지 크기. 페이징을 안 쓰면 null
 * @param totalPages 전체 페이지 수. 페이징을 안 쓰면 null
 */
public record EpisodeListResponse(Long runId, int total, List<EpisodeResponse> items,
                                  Integer page, Integer size, Integer totalPages) {

    /** 페이징 없이 전체를 돌려줄 때 */
    public static EpisodeListResponse all(Long runId, List<EpisodeResponse> items) {
        return new EpisodeListResponse(runId, items.size(), items, null, null, null);
    }
}
