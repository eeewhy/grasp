package com.example.grasp.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.example.grasp.domain.User;
import com.example.grasp.dto.auth.TokenResponse;
import com.example.grasp.exception.NotFoundException;
import com.example.grasp.repository.UserRepository;
import com.example.grasp.security.AuthUser;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/** Python 수집기용 API 토큰 발급·폐기·확인 (A 담당) */
@Slf4j
@Service
@RequiredArgsConstructor
public class ApiTokenService {

    private static final String PREFIX = "grasp_";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository userRepository;

    /** 새 토큰 발급 (이전 토큰은 자동으로 무효). 원문은 응답으로 한 번만 돌려준다 */
    @Transactional
    public TokenResponse issue(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new NotFoundException("USER_NOT_FOUND", userId));
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String raw = PREFIX + Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        user.changeApiTokenHash(sha256(raw));
        log.info("api token issued userId={}", userId);
        return new TokenResponse(raw, "Authorization: Bearer " + raw);
    }

    /** 토큰 폐기 */
    @Transactional
    public void revoke(Long userId) {
        userRepository.findById(userId).ifPresent(u -> u.changeApiTokenHash(null));
        log.info("api token revoked userId={}", userId);
    }

    /** 토큰 원문으로 사용자 찾기 (필터에서 사용) */
    @Transactional(readOnly = true)
    public Optional<AuthUser> authenticate(String rawToken) {
        if (rawToken == null || !rawToken.startsWith(PREFIX)) return Optional.empty();
        return userRepository.findByApiTokenHash(sha256(rawToken)).map(AuthUser::from);
    }

    private static String sha256(String s) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(s.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}