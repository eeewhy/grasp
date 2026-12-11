package com.example.grasp.exception;

import org.springframework.http.HttpStatus;

public class ForbiddenException extends ApiException {
    public ForbiddenException(String code, Object id) {
        super(HttpStatus.FORBIDDEN, code, code + ": " + id, id);
    }
}
