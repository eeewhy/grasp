import { apiFetch } from "./client";

export function listModels() {
  return apiFetch("/models");
}

export function getModel(modelId) {
  return apiFetch(`/models/${modelId}`);
}

export function uploadModel({ file, version, description, sourceRunId }) {
  const form = new FormData();
  form.append("file", file);
  if (version) form.append("version", version);
  if (description) form.append("description", description);
  if (sourceRunId) form.append("sourceRunId", sourceRunId);
  return apiFetch("/models", { method: "POST", body: form });
}

export function updateModelDescription(modelId, description) {
  return apiFetch(`/models/${modelId}`, { method: "PATCH", body: { description } });
}

export function deleteModel(modelId) {
  return apiFetch(`/models/${modelId}`, { method: "DELETE" });
}

export function modelFileUrl(modelId) {
  return `/api/models/${modelId}/file`;
}
