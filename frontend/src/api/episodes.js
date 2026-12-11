import { apiFetch } from "./client";

export function listEpisodes(runId, { success, failureType, page, size } = {}) {
  const params = new URLSearchParams();
  if (success !== undefined) params.set("success", String(success));
  if (failureType) params.set("failureType", failureType);
  // page/size를 안 주면 서버가 전체를 돌려준다 (차트처럼 전체가 필요한 곳).
  if (page !== undefined) params.set("page", String(page));
  if (size !== undefined) params.set("size", String(size));
  const qs = params.toString();
  return apiFetch(`/runs/${runId}/episodes${qs ? `?${qs}` : ""}`);
}

export function episodesCsvUrl(runId, lang = "ko") {
  return `/api/exports/runs/${runId}/episodes.csv?lang=${encodeURIComponent(lang)}`;
}

export function getEpisode(runId, episodeNo) {
  return apiFetch(`/runs/${runId}/episodes/${episodeNo}`);
}

// 실패 회차에 (미리 업로드해둔) 영상 첨부파일을 연결한다.
export function linkVideo(runId, episodeNo, videoAttachmentId) {
  return apiFetch(`/runs/${runId}/episodes/${episodeNo}`, {
    method: "PATCH",
    body: { videoAttachmentId },
  });
}

export function listAttachments(runId, kind) {
  const qs = kind ? `?kind=${kind}` : "";
  return apiFetch(`/runs/${runId}/attachments${qs}`);
}

export function uploadAttachment(runId, { file, kind }) {
  const form = new FormData();
  form.append("file", file);
  return apiFetch(`/runs/${runId}/attachments?kind=${kind}`, { method: "POST", body: form });
}

export function attachmentFileUrl(attachmentId) {
  return `/api/attachments/${attachmentId}/file`;
}

export function deleteAttachment(attachmentId) {
  return apiFetch(`/attachments/${attachmentId}`, { method: "DELETE" });
}
