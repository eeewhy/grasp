package com.example.grasp.controller;

import java.net.URI;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import com.example.grasp.dto.auth.SignupRequest;
import com.example.grasp.dto.auth.UserResponse;
import com.example.grasp.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final AuthService authService;

    /** 회원가입: 201 Created + Location */
    @PostMapping
    public ResponseEntity<UserResponse> signup(@Valid @RequestBody SignupRequest req) {
        UserResponse res = authService.signup(req);
        return ResponseEntity.created(URI.create("/api/users/" + res.id())).body(res);
    }
}
