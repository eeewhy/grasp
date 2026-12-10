import { apiFetch } from "./client";

export function listRuns({ archived = false, kind } = {}) {
  const params = new URLSearchParams({ archived: String(archived) });
  if (kind) params.set("kind", kind);
  return apiFetch(`/runs?${params.toString()}`);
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

export function getRunSummary(runId) {
  return apiFetch(`/runs/${runId}/summary`);
}

export function getDashboard() {
  return apiFetch("/dashboard");
}

export function compareRuns(runAId, runBId) {
  return apiFetch(`/comparisons?runA=${runAId}&runB=${runBId}`);
}
