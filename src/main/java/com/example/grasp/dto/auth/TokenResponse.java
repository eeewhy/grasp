package com.example.grasp.dto.auth;

/** 수집 토큰 발급 응답. token 원문은 이때 한 번만 보여 준다 (서버에는 해시만 저장) */
public record TokenResponse(String token, String usage) {
}