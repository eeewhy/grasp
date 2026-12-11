package com.example.grasp.dto;

import java.util.List;

/**
 * 목록 응답에 전체 건수를 같이 넘기기 위한 내부용 그릇.
 *
 * <p>실험 목록 API는 기존 호출자(수집기·프런트엔드)가 JSON 배열을 그대로 기대하므로
 * 응답 본문 모양을 바꾸지 않고, 전체 건수는 {@code X-Total-Count} 헤더로 내려준다.
 */
public record PagedResult<T>(List<T> items, long total) {
}
