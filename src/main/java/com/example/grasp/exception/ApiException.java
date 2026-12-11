package com.example.grasp.exception;

import org.springframework.http.HttpStatus;
import lombok.Getter;

/**
 * 서비스 계층이 던지는 업무 예외. {@link GlobalExceptionHandler}가 ProblemDetail로 바꿔 응답한다.
 *
 * <p>{@code message}는 한국어 기본 문구(메시지 번들에 키가 없을 때 쓰는 대체 문구)이고,
 * {@code args}는 번들 문구의 {@code {0}}, {@code {1}} 자리에 들어갈 값이다.
 * 응답에 실제로 쓰이는 문구는 요청 언어에 맞춰 {@code error.<코드>} 키로 다시 찾는다.
 */
@Getter
public abstract class ApiException extends RuntimeException {
    private final HttpStatus status;
    private final String code;
    private final Object[] args;

    protected ApiException(HttpStatus status, String code, String message, Object... args) {
        super(message);
        this.status = status;
        this.code = code;
        this.args = args == null ? new Object[0] : args;
    }
}
