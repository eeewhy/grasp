package com.example.grasp.controller;

import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.cache.CacheManager;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import com.example.grasp.admin.AdminController;
import com.example.grasp.admin.AdminService;
import com.example.grasp.admin.AdminStatsResponse;
import com.example.grasp.config.SecurityConfig;
import com.example.grasp.domain.Role;
import com.example.grasp.security.AuthUser;
import com.example.grasp.service.ApiTokenService;

/**
 * 운영자 API의 접근 통제 테스트.
 *
 * <p>화면에서 메뉴를 숨기는 것만으로는 막은 게 아니다. 실제 차단은 SecurityConfig의
 * `/api/admin/**` → `hasRole("ADMIN")` 규칙이 하므로, 일반 회원·비로그인 요청이
 * 컨트롤러에 **도달하지 못하는지**까지 확인한다.
 */
@WebMvcTest(AdminController.class)
@Import(SecurityConfig.class)
@MockitoBean(types = {ApiTokenService.class, CacheManager.class})
class AdminControllerSecurityTest {

    private static final AuthUser MEMBER = new AuthUser(99L, "member@example.test", "unused", Role.MEMBER);
    private static final AuthUser ADMIN = new AuthUser(1L, "admin@example.test", "unused", Role.ADMIN);

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private AdminService adminService;

    @Test
    void 운영자는_회원_목록을_볼_수_있다() throws Exception {
        when(adminService.users()).thenReturn(List.of());

        mockMvc.perform(get("/api/admin/users").with(user(ADMIN)))
                .andExpect(status().isOk());
    }

    @Test
    void 운영자는_전체_통계를_볼_수_있다() throws Exception {
        when(adminService.stats()).thenReturn(new AdminStatsResponse(3, 20, 599, 185, 7, 35033451));

        mockMvc.perform(get("/api/admin/stats").with(user(ADMIN)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.episodeCount").value(599));
    }

    @Test
    void 일반_회원은_403이고_서비스까지_가지_않는다() throws Exception {
        mockMvc.perform(get("/api/admin/users").with(user(MEMBER)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCESS_DENIED"));

        verifyNoInteractions(adminService);
    }

    @Test
    void 일반_회원은_통계도_403이다() throws Exception {
        mockMvc.perform(get("/api/admin/stats").with(user(MEMBER)))
                .andExpect(status().isForbidden());

        verifyNoInteractions(adminService);
    }

    @Test
    void 비로그인은_401이다() throws Exception {
        mockMvc.perform(get("/api/admin/users"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));

        verifyNoInteractions(adminService);
    }
}
