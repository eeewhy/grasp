package com.example.grasp.service;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.example.grasp.domain.User;
import com.example.grasp.dto.auth.SignupRequest;
import com.example.grasp.dto.auth.UserResponse;
import com.example.grasp.exception.BadRequestException;
import com.example.grasp.exception.ConflictException;
import com.example.grasp.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Transactional
    public UserResponse signup(SignupRequest req) {
        // 1. 비밀번호 확인
        if (!req.password().equals(req.passwordConfirm())) {
            throw new BadRequestException("PASSWORD_MISMATCH", "비밀번호 확인이 일치하지 않습니다.");
        }
        // 2. 이메일 중복 검사
        String email = req.email().trim();
        if (userRepository.existsByEmail(email)) {
            throw new ConflictException("EMAIL_DUPLICATED", email);
        }
        // 3. 비밀번호 해시 후 저장 (역할은 MEMBER)
        User saved = userRepository.save(
                User.create(email, passwordEncoder.encode(req.password()), req.nickname().trim()));

        log.info("signup userId={} email={}", saved.getId(), email);
        return UserResponse.from(saved);
    }
}
