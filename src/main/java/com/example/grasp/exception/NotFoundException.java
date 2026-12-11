package com.example.grasp.exception;

import org.springframework.http.HttpStatus;

public class NotFoundException extends ApiException {
    public NotFoundException(String code, Object id) {
        super(HttpStatus.NOT_FOUND, code, code + ": " + id, id);
    }
}
