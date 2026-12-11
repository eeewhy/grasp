package com.example.grasp.admin;

import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import com.example.grasp.domain.Role;
import com.example.grasp.domain.User;
import com.example.grasp.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * 기동할 때 설정에 적힌 이메일 계정을 운영자로 올린다.
 *
 * <p>회원가입은 항상 MEMBER로 만들기 때문에, 첫 운영자를 만들 방법이 필요하다.
 * `app.admin-emails`(쉼표 구분)에 이메일을 적고 다시 띄우면 그 계정이 ADMIN이 된다.
 * 아직 가입하지 않은 이메일은 건너뛴다(가입 후 다시 띄우면 적용된다).
 * 권한을 내리지는 않는다 — 회수는 관리자 화면에서 한다.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AdminAccountInitializer implements ApplicationRunner {

    private final UserRepository userRepository;

    @Value("${app.admin-emails:}")
    private List<String> adminEmails;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (adminEmails == null || adminEmails.isEmpty()) {
            return;
        }
        for (String email : adminEmails) {
            String trimmed = email == null ? "" : email.trim();
            if (trimmed.isEmpty()) {
                continue;
            }
            userRepository.findByEmail(trimmed).ifPresentOrElse(this::promote,
                    () -> log.info("admin email not registered yet, skipped: {}", trimmed));
        }
    }

    private void promote(User user) {
        if (user.isAdmin()) {
            return;
        }
        user.changeRole(Role.ADMIN);
        log.info("granted ADMIN to {}", user.getEmail());
    }
}
