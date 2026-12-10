import { http, HttpResponse } from "msw";

// 리플레이 화면의 "회차 목록을 못 불러왔을 때" 에러 처리를 테스트하기 위한 핸들러.
// 실제 백엔드 대신 /api/runs/:runId/episodes 요청을 일부러 500으로 응답한다.
export const handlers = [
  http.get("/api/runs/:runId/episodes", () => {
    return HttpResponse.json(
      { status: 500, title: "Internal Server Error", code: "MOCK_FAILURE", detail: "(MSW mock) 회차 목록 조회에 실패했습니다." },
      { status: 500 },
    );
  }),
];
