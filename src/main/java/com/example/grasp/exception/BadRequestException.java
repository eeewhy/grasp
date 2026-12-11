package com.example.grasp.exception;

import org.springframework.http.HttpStatus;

public class BadRequestException extends ApiException {
    public BadRequestException(String code, String message, Object... args) {
        super(HttpStatus.BAD_REQUEST, code, message, args);
    }
}
