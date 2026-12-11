package com.example.grasp.admin;

import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import com.example.grasp.security.AuthUser;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

/**
 * 운영자 전용 API.
 *
 * <p>접근 통제는 SecurityConfig의 `/api/admin/**` → `hasRole("ADMIN")` 규칙이 담당한다.
 * 권한이 없는 회원이 호출하면 403(ACCESS_DENIED)이 JSON으로 돌아간다.
 */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private final AdminService adminService;

    /** 회원 목록 + 회원별 실험·회차 수 */
    @GetMapping("/users")
    public List<AdminUserResponse> users() {
        return adminService.users();
    }

    /** 전체 규모 지표 */
    @GetMapping("/stats")
    public AdminStatsResponse stats() {
        return adminService.stats();
    }

    /** 회원 권한 변경 (같은 값을 다시 보내도 결과가 같아 PUT) */
    @PutMapping("/users/{userId}/role")
    public AdminUserResponse changeRole(@PathVariable("userId") Long userId,
                                        @Valid @RequestBody RoleChangeRequest req,
                                        @AuthenticationPrincipal AuthUser user) {
        return adminService.changeRole(userId, req.role(), user.id());
    }
}
