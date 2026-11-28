package com.example.grasp.controller;

import java.util.Map;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import com.example.grasp.security.AuthUser;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    /** CSRF 토큰 발급 (React가 앱 시작할 때 한 번 호출) */
    @GetMapping("/csrf")
    public Map<String, String> csrf(CsrfToken token) {
        return Map.of("headerName", token.getHeaderName(), "token", token.getToken());
    }

    /** 현재 로그인한 사용자 */
    @GetMapping("/me")
    public Map<String, String> me(@AuthenticationPrincipal AuthUser user) {
        return Map.of("id", String.valueOf(user.id()),
                      "email", user.email(),
                      "role", user.role().name());
    }
}