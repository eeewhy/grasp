package com.example.grasp.security;

import java.io.IOException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;
import com.example.grasp.service.ApiTokenService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * "Authorization: Bearer grasp_..." 헤더의 토큰으로 로그인 처리.
 * 토큰이 맞으면 세션 로그인과 똑같은 AuthUser를 넣어 주므로, 컨트롤러는 차이를 모른다.
 * (@Component를 붙이지 않는다: 붙이면 모든 요청에 자동 등록되기 때문. SecurityConfig에서 직접 만든다)
 */
@Slf4j
@RequiredArgsConstructor
public class ApiTokenAuthFilter extends OncePerRequestFilter {

    private final ApiTokenService apiTokenService;

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String header = req.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            String raw = header.substring(7).trim();
            apiTokenService.authenticate(raw).ifPresentOrElse(user -> {
                var auth = new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities());
                SecurityContextHolder.getContext().setAuthentication(auth);
            }, () -> log.warn("invalid api token {} {}", req.getMethod(), req.getRequestURI()));
        }
        chain.doFilter(req, res);
    }
}