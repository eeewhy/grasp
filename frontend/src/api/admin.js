import { apiFetch } from "./client";

// 운영자(ADMIN) 전용. 권한이 없으면 서버가 403으로 막는다.
export function listUsers() {
  return apiFetch("/admin/users");
}

export function getAdminStats() {
  return apiFetch("/admin/stats");
}

export function setUserRole(userId, role) {
  return apiFetch(`/admin/users/${userId}/role`, { method: "PUT", body: { role } });
}
