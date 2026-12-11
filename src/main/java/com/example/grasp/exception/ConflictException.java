package com.example.grasp.exception;

import org.springframework.http.HttpStatus;

public class ConflictException extends ApiException {
    public ConflictException(String code, Object detail) {
        super(HttpStatus.CONFLICT, code, code + ": " + detail, detail);
    }
}
