package com.example.grasp.config;

import java.io.IOException;
import java.util.Collections;
import java.util.Locale;
import org.springframework.context.MessageSource;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import com.example.grasp.security.ApiTokenAuthFilter;
import com.example.grasp.service.ApiTokenService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Configuration
public class SecurityConfig {

    /** 비밀번호는 BCrypt 해시로 저장·비교 */
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    /**
     * 1번 체인: Python 수집기용 (토큰 로그인).
     * "Authorization: Bearer ..." 헤더가 있고 회차·첨부 업로드 주소일 때만 이 체인을 탄다.
     * 쿠키·세션을 안 쓰므로 CSRF가 필요 없다.
     */
    @Bean
    @Order(1)
    public SecurityFilterChain tokenChain(HttpSecurity http, ApiTokenService apiTokenService,
                                          MessageSource messages) throws Exception {
        http
            .securityMatcher(req -> {
                String header = req.getHeader("Authorization");
                return header != null && header.startsWith("Bearer ")
                    && req.getRequestURI().matches("/api/runs/\\d+/(episodes|attachments).*");
            })
            .csrf(csrf -> csrf.disable())
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .addFilterBefore(new ApiTokenAuthFilter(apiTokenService), UsernamePasswordAuthenticationFilter.class)
            .authorizeHttpRequests(auth -> auth.anyRequest().authenticated())
            .exceptionHandling(ex -> ex
                .authenticationEntryPoint((req, res, e) ->
                    writeJson(messages, req, res, 401, "INVALID_TOKEN",
                              "토큰이 없거나 올바르지 않습니다.")));
        return http.build();
    }

    /** 2번 체인: 브라우저(React)용 (세션 로그인 + CSRF) */
    @Bean
    @Order(2)
    public SecurityFilterChain webChain(HttpSecurity http, MessageSource messages) throws Exception {
        http
            // CSRF: XSRF-TOKEN 쿠키 값을 X-XSRF-TOKEN 헤더로 보내야 POST/PATCH/DELETE 가능
            .csrf(csrf -> csrf
                .csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse())
                .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler()))

            // 회원/비회원 접근 규칙
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/", "/index.html", "/assets/**", "/login", "/signup", "/error").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/auth/csrf").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/users", "/api/auth/login").permitAll()
                .requestMatchers("/api/admin/**").hasRole("ADMIN")
                .requestMatchers("/api/**").authenticated()
                .anyRequest().permitAll())

            // 로그인: email, password 폼으로 받고 redirect 대신 JSON 응답
            .formLogin(form -> form
                .loginPage("/login")
                .loginProcessingUrl("/api/auth/login")
                .usernameParameter("email")
                .passwordParameter("password")
                .successHandler((req, res, authn) -> {
                    log.info("login success email={}", authn.getName());
                    writeJson(messages, req, res, 200, "LOGIN_OK", "로그인되었습니다.");
                })
                .failureHandler((req, res, ex) -> {
                    log.warn("login failed email={}", req.getParameter("email"));
                    writeJson(messages, req, res, 401, "LOGIN_FAILED",
                              "이메일 또는 비밀번호가 올바르지 않습니다.");
                })
                .permitAll())

            .logout(logout -> logout
                .logoutUrl("/api/auth/logout")
                .logoutSuccessHandler((req, res, authn) -> res.setStatus(204)))

            // 비로그인 401, 권한 없음 403 (JSON)
            .exceptionHandling(ex -> ex
                .authenticationEntryPoint((req, res, e) ->
                    writeJson(messages, req, res, 401, "UNAUTHORIZED", "로그인이 필요합니다."))
                .accessDeniedHandler((req, res, e) ->
                    writeJson(messages, req, res, 403, "ACCESS_DENIED", "권한이 없습니다.")));

        return http.build();
    }

    /**
     * 필터 단계(DispatcherServlet 밖)의 응답이라 LocaleContextHolder가 아직 비어 있다.
     * 그래서 요청의 Accept-Language를 직접 읽어 messages 번들에서 문구를 찾는다.
     */
    private static void writeJson(MessageSource messages, HttpServletRequest req,
                                  HttpServletResponse res, int status, String code, String detail)
            throws IOException {
        Locale locale = LocaleConfig.resolve(Collections.list(req.getLocales()));
        String localized = messages.getMessage("error." + code, null, detail, locale);
        res.setStatus(status);
        res.setContentType("application/json;charset=UTF-8");
        res.getWriter().write("{\"status\":" + status + ",\"code\":\"" + code
                + "\",\"detail\":\"" + localized + "\"}");
    }
}