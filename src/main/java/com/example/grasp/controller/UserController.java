package com.example.grasp.controller;

import java.net.URI;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import com.example.grasp.dto.auth.SignupRequest;
import com.example.grasp.dto.auth.TokenResponse;
import com.example.grasp.dto.auth.UserResponse;
import com.example.grasp.security.AuthUser;
import com.example.grasp.service.ApiTokenService;
import com.example.grasp.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final AuthService authService;
    private final ApiTokenService apiTokenService;

    /** 회원가입: 201 Created + Location */
    @PostMapping
    public ResponseEntity<UserResponse> signup(@Valid @RequestBody SignupRequest req) {
        UserResponse res = authService.signup(req);
        return ResponseEntity.created(URI.create("/api/users/" + res.id())).body(res);
    }

    /** 수집기용 토큰 발급 (다시 부르면 새 토큰, 이전 토큰은 무효) */
    @PostMapping("/me/token")
    public ResponseEntity<TokenResponse> issueToken(@AuthenticationPrincipal AuthUser user) {
        return ResponseEntity.status(HttpStatus.CREATED).body(apiTokenService.issue(user.id()));
    }

    /** 수집기용 토큰 폐기 */
    @DeleteMapping("/me/token")
    public ResponseEntity<Void> revokeToken(@AuthenticationPrincipal AuthUser user) {
        apiTokenService.revoke(user.id());
        return ResponseEntity.noContent().build();
    }
}