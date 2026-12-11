package com.example.grasp.admin;

import java.time.LocalDateTime;
import com.example.grasp.domain.Role;

/** 관리자 화면의 회원 한 명. runCount/episodeCount는 권한 변경 응답에서는 null이다. */
public record AdminUserResponse(
        Long id,
        String email,
        String nickname,
        Role role,
        LocalDateTime createdAt,
        Long runCount,
        Long episodeCount) {
}
