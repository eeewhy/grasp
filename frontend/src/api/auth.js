import { apiFetch, ensureCsrfCookie, getCookie, ApiError } from "./client";

// 로그인은 Spring Security의 기본 폼 로그인이라 JSON이 아니라
// application/x-www-form-urlencoded 형식으로 email/password를 보내야 한다.
export async function login(email, password) {
  await ensureCsrfCookie();
  const token = getCookie("XSRF-TOKEN");

  const res = await fetch("/api/auth/login", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      ...(token ? { "X-XSRF-TOKEN": token } : {}),
    },
    body: new URLSearchParams({ email, password }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new ApiError(res.status, data.code, data.detail);
  }
  return data;
}

export function logout() {
  return apiFetch("/auth/logout", { method: "POST" });
}

export function fetchMe() {
  return apiFetch("/auth/me");
}

export function signup({ email, password, passwordConfirm, nickname }) {
  return apiFetch("/users", {
    method: "POST",
    body: { email, password, passwordConfirm, nickname },
  });
}

// 시뮬레이터 결과를 보내는 Python 수집기가 쓸 토큰. 다시 발급받으면 이전 토큰은 무효가 된다.
export function issueCollectorToken() {
  return apiFetch("/users/me/token", { method: "POST" });
}

export function revokeCollectorToken() {
  return apiFetch("/users/me/token", { method: "DELETE" });
}
