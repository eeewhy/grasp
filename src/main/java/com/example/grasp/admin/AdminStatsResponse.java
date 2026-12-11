package com.example.grasp.admin;

/** 관리자 화면의 전체 규모 지표 */
public record AdminStatsResponse(
        long userCount,
        long runCount,
        long episodeCount,
        long attachmentCount,
        long modelCount,
        long attachmentBytes) {
}
