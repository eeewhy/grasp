package com.example.grasp.config;

import java.io.IOException;
import java.util.Collections;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.MessageSource;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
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
     * 0번 체인: 운영 지표(Actuator) 전용.
     *
     * <p>`/actuator/**`는 예전에 로그인 없이 열려 있었다(`anyRequest().permitAll()`에 걸려서).
     * 지표에는 요청 경로·캐시 상태 같은 내부 정보가 들어가므로 자격증명을 요구한다.
     *
     * <p>Prometheus 같은 수집기는 세션 쿠키를 쓸 수 없어서 **HTTP Basic 전용 계정**을 둔다.
     * `app.metrics.password`(환경변수 `APP_METRICS_PASSWORD`)를 설정하면 그 계정이 만들어지고,
     * 비워 두면 계정이 아예 없어서 모든 요청이 401이다 — 기본값은 "잠긴 상태"다.
     * 이 계정은 DB 회원과 완전히 분리돼 있고 지표 읽기 권한(ROLE_METRICS)만 가진다.
     */
    @Bean
    @Order(0)
    public SecurityFilterChain metricsChain(HttpSecurity http, PasswordEncoder passwordEncoder,
            @Value("${app.metrics.username:metrics}") String metricsUsername,
            @Value("${app.metrics.password:}") String metricsPassword) throws Exception {
        http
            .securityMatcher("/actuator/**")
            .csrf(csrf -> csrf.disable())
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth.anyRequest().hasRole("METRICS"))
            // 표준 Basic 인증 흐름을 그대로 둔다 — 수집기가 WWW-Authenticate로 판단할 수 있다.
            .httpBasic(basic -> basic.realmName("GraspLab metrics"))
            .userDetailsService(metricsUser(metricsUsername, metricsPassword, passwordEncoder));
        return http.build();
    }

    /** 지표 전용 계정. 비밀번호가 비어 있으면 계정 없이 돌려줘서 모든 접근이 막힌다. */
    private UserDetailsService metricsUser(String username, String password, PasswordEncoder encoder) {
        InMemoryUserDetailsManager users = new InMemoryUserDetailsManager();
        if (password == null || password.isBlank()) {
            log.info("actuator locked: app.metrics.password is not set, so /actuator/** rejects every request");
            return users;
        }
        users.createUser(User.withUsername(username)
                .password(encoder.encode(password))
                .roles("METRICS")
                .build());
        log.info("actuator metrics user enabled: {}", username);
        return users;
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
                // 정적 자원과 해시 라우팅용 경로만 남는다. /actuator/**는 0번 체인이 가져간다.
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