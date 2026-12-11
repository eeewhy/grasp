package com.example.grasp.exception;

import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.context.MessageSource;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.servlet.resource.NoResourceFoundException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * 모든 API 오류를 ProblemDetail(JSON)로 통일해서 응답한다.
 *
 * <p>응답 문구는 요청의 {@code Accept-Language}에 맞춰 메시지 번들에서 찾는다
 * (한국어 {@code messages.properties} / 영어 {@code messages_en.properties}).
 * 번들에 키가 없으면 코드에 적힌 한국어 기본 문구를 그대로 쓴다.
 */
@Slf4j
@RestControllerAdvice
@RequiredArgsConstructor
public class GlobalExceptionHandler {

    private final MessageSource messageSource;

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<ProblemDetail> handleApi(ApiException e, HttpServletRequest req) {
        log.warn("{} {} -> {} {}", req.getMethod(), req.getRequestURI(),
                 e.getStatus().value(), e.getCode());
        return problem(e.getStatus(), e.getCode(), e.getMessage(), e.getArgs());
    }

    @ExceptionHandler(MissingServletRequestPartException.class)
    public ResponseEntity<ProblemDetail> handleMissingPart(MissingServletRequestPartException e) {
        return problem(HttpStatus.BAD_REQUEST, "MISSING_PART",
                e.getRequestPartName() + " 파일이 필요합니다.", e.getRequestPartName());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ProblemDetail> handleValid(MethodArgumentNotValidException e) {
        Locale locale = LocaleContextHolder.getLocale();
        List<Map<String, String>> errors = e.getFieldErrors().stream()
            .map(f -> Map.of("field", f.getField(),
                             "message", fieldMessage(f, locale)))
            .toList();
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,
                message("error.VALIDATION_FAILED", "입력값을 확인하세요.", locale));
        pd.setProperty("code", "VALIDATION_FAILED");
        pd.setProperty("errors", errors);
        return ResponseEntity.badRequest().body(pd);
    }

    /** @RequestParam의 @Min/@Max 위반 (예: page=-1, size=999) */
    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ProblemDetail> handleConstraint(ConstraintViolationException e) {
        Locale locale = LocaleContextHolder.getLocale();
        List<Map<String, String>> errors = e.getConstraintViolations().stream()
            .map(v -> Map.of("field", lastNode(v.getPropertyPath().toString()),
                             "message", constraintMessage(v, locale)))
            .toList();
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,
                message("error.VALIDATION_FAILED", "입력값을 확인하세요.", locale));
        pd.setProperty("code", "VALIDATION_FAILED");
        pd.setProperty("errors", errors);
        return ResponseEntity.badRequest().body(pd);
    }

    /**
     * 파라미터 제약 위반 문구. `constraint.<파라미터>.<제약>` 키로 번역하고,
     * 없으면 Bean Validation 기본 문구(영어)를 그대로 쓴다.
     */
    private String constraintMessage(ConstraintViolation<?> violation, Locale locale) {
        String field = lastNode(violation.getPropertyPath().toString());
        String constraint = violation.getConstraintDescriptor().getAnnotation()
                .annotationType().getSimpleName();
        Object[] args = { violation.getInvalidValue() };
        return messageSource.getMessage("constraint." + field + "." + constraint, args,
                String.valueOf(violation.getMessage()), locale);
    }

    /** "list.size" 처럼 메서드 경로가 붙어 오므로 마지막 조각만 쓴다. */
    private static String lastNode(String propertyPath) {
        int dot = propertyPath.lastIndexOf('.');
        return dot < 0 ? propertyPath : propertyPath.substring(dot + 1);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ProblemDetail> handleBadJson(HttpMessageNotReadableException e) {
        return problem(HttpStatus.BAD_REQUEST, "BAD_JSON", "요청 본문을 읽을 수 없습니다.");
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<ProblemDetail> handleMissingParam(MissingServletRequestParameterException e) {
        return problem(HttpStatus.BAD_REQUEST, "MISSING_PARAMETER",
                e.getParameterName() + " 값이 필요합니다.", e.getParameterName());
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ProblemDetail> handleTypeMismatch(MethodArgumentTypeMismatchException e) {
        return problem(HttpStatus.BAD_REQUEST, "TYPE_MISMATCH",
                e.getName() + " 값의 형식이 올바르지 않습니다.", e.getName());
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ProblemDetail> handleNoResource(NoResourceFoundException e) {
        return problem(HttpStatus.NOT_FOUND, "NOT_FOUND", "요청한 주소가 없습니다.");
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ProblemDetail> handleMethod(HttpRequestMethodNotSupportedException e) {
        return problem(HttpStatus.METHOD_NOT_ALLOWED, "METHOD_NOT_ALLOWED", e.getMessage());
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<ProblemDetail> handleTooLarge(MaxUploadSizeExceededException e) {
        return problem(HttpStatus.CONTENT_TOO_LARGE, "FILE_TOO_LARGE", "파일이 너무 큽니다.");
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ProblemDetail> handleIntegrity(DataIntegrityViolationException e) {
        log.warn("data integrity violation: {}", e.getMostSpecificCause().getMessage());
        return problem(HttpStatus.CONFLICT, "DATA_CONFLICT", "이미 존재하는 데이터입니다.");
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ProblemDetail> handleEtc(Exception e, HttpServletRequest req) {
        log.error("unhandled error {} {}", req.getMethod(), req.getRequestURI(), e);
        return problem(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "서버 오류가 발생했습니다.");
    }

    private ResponseEntity<ProblemDetail> problem(HttpStatus status, String code, String detail,
                                                  Object... args) {
        // 문자열로 넘겨야 MessageFormat이 id 같은 숫자에 천 단위 구분기호를 넣지 않는다.
        Object[] textArgs = Arrays.stream(args).map(String::valueOf).toArray();
        String localized = message("error." + code, detail, LocaleContextHolder.getLocale(), textArgs);
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(status, localized);
        pd.setProperty("code", code);
        return ResponseEntity.status(status).body(pd);
    }

    /** 번들에 키가 있으면 번역문, 없으면 fallback(코드에 적힌 한국어)을 쓴다. */
    private String message(String key, String fallback, Locale locale, Object... args) {
        return messageSource.getMessage(key, args, fallback, locale);
    }

    /**
     * 검증 실패 문구. FieldError는 {@code NotBlank.signupRequest.email} 같은 메시지 코드를
     * 들고 있어서, 번들에 그 키가 있으면 요청 언어로 번역되고 없으면 애노테이션의
     * {@code message} 속성(한국어)이 그대로 쓰인다.
     */
    private String fieldMessage(FieldError error, Locale locale) {
        return messageSource.getMessage(error, locale);
    }
}
