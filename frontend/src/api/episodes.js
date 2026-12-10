import { apiFetch } from "./client";

export function listEpisodes(runId, { success, failureType } = {}) {
  const params = new URLSearchParams();
  if (success !== undefined) params.set("success", String(success));
  if (failureType) params.set("failureType", failureType);
  const qs = params.toString();
  return apiFetch(`/runs/${runId}/episodes${qs ? `?${qs}` : ""}`);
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
