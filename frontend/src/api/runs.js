import { apiFetch, apiFetchList } from "./client";

export function listRuns({ archived = false, kind } = {}) {
  const params = new URLSearchParams({ archived: String(archived) });
  if (kind) params.set("kind", kind);
  return apiFetch(`/runs?${params.toString()}`);
}

// 페이지 단위 조회. 응답 본문은 배열이고 전체 건수는 X-Total-Count 헤더로 온다.
export function listRunsPage({ archived = false, kind, name, page = 0, size = 10 } = {}) {
  const params = new URLSearchParams({
    archived: String(archived),
    page: String(page),
    size: String(size),
  });
  if (kind) params.set("kind", kind);
  if (name) params.set("name", name);   // 이름 검색도 서버에서 (현재 페이지만 걸러내지 않도록)
  return apiFetchList(`/runs?${params.toString()}`);
}

// CSV 내보내기는 <a href>로 바로 내려받으므로 주소만 만들어 준다 (세션 쿠키가 같이 간다).
export function runsCsvUrl({ archived = false, lang = "ko" } = {}) {
  const params = new URLSearchParams({ archived: String(archived), lang });
  return `/api/exports/runs.csv?${params.toString()}`;
}

export function getRun(runId) {
  return apiFetch(`/runs/${runId}`);
}

export function createRun(payload) {
  return apiFetch("/runs", { method: "POST", body: payload });
}

export function updateRun(runId, payload) {
  return apiFetch(`/runs/${runId}`, { method: "PATCH", body: payload });
}

export function archiveRun(runId) {
  return apiFetch(`/runs/${runId}`, { method: "DELETE" });
}

// 보관/복원을 한 엔드포인트로 처리한다. 같은 값을 다시 보내도 결과가 같아서 PUT이다.
export function setRunArchived(runId, archived) {
  return apiFetch(`/runs/${runId}/archived`, { method: "PUT", body: { archived } });
}

export function getRunSummary(runId) {
  return apiFetch(`/runs/${runId}/summary`);
}

export function getDashboard() {
  return apiFetch("/dashboard");
}

export function compareRuns(runAId, runBId) {
  return apiFetch(`/comparisons?runA=${runAId}&runB=${runBId}`);
}
