// 공통 fetch 래퍼. 백엔드는 세션(쿠키) 로그인 + CSRF 쿠키 방식이라
// 모든 요청에 credentials: "same-origin"이 필요하고, GET이 아닌 요청에는
// XSRF-TOKEN 쿠키 값을 X-XSRF-TOKEN 헤더로 같이 보내야 한다.

import { getLang, translate } from "../i18n";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export class ApiError extends Error {
  constructor(status, code, detail) {
    // detail은 백엔드가 Accept-Language에 맞춰 번역해 보낸 문구다.
    // 그게 없을 때만(네트워크 오류 등) 프런트 사전에서 대체 문구를 만든다.
    super(detail || translate(getLang(), "api.failed", { status }));
    this.status = status;
    this.code = code;
  }
}

export function getCookie(name) {
  const match = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
  return match ? decodeURIComponent(match[1]) : null;
}

// CSRF 쿠키는 /api/auth/csrf를 한 번 호출해야 내려온다(서버가 lazy하게 발급).
// 이미 쿠키가 있으면 다시 호출하지 않는다.
let csrfRequest = null;
export async function ensureCsrfCookie() {
  if (getCookie("XSRF-TOKEN")) return;
  if (!csrfRequest) {
    csrfRequest = fetch("/api/auth/csrf", { credentials: "same-origin" }).finally(() => {
      csrfRequest = null;
    });
  }
  await csrfRequest;
}

/**
 * 목록 조회용. 응답 본문과 함께 서버가 보낸 전체 건수(X-Total-Count)를 돌려준다.
 * 페이징을 쓰는 화면(실험 목록)에서 "몇 페이지인지" 계산하는 데 쓴다.
 */
export async function apiFetchList(path, options) {
  const { data, response } = await apiFetchRaw(path, options);
  const total = Number(response.headers.get("X-Total-Count"));
  return {
    items: data ?? [],
    total: Number.isFinite(total) ? total : (data?.length ?? 0),
  };
}

export async function apiFetch(path, options) {
  const { data } = await apiFetchRaw(path, options);
  return data;
}

async function apiFetchRaw(path, { method = "GET", body, headers = {} } = {}) {
  const needsCsrf = !SAFE_METHODS.has(method);
  if (needsCsrf) await ensureCsrfCookie();

  // 백엔드(messages.properties / messages_en.properties)가 오류·검증 문구를
  // 이 언어로 돌려준다. 화면 문구와 서버 문구의 언어를 맞추기 위해 항상 보낸다.
  const finalHeaders = { "Accept-Language": getLang(), ...headers };
  if (needsCsrf) {
    const token = getCookie("XSRF-TOKEN");
    if (token) finalHeaders["X-XSRF-TOKEN"] = token;
  }

  const isFormData = body instanceof FormData;
  let finalBody = body;
  if (body !== undefined && !isFormData) {
    finalHeaders["Content-Type"] = "application/json";
    finalBody = JSON.stringify(body);
  }

  const res = await fetch(`/api${path}`, {
    method,
    headers: finalHeaders,
    body: finalBody,
    credentials: "same-origin",
  });

  if (res.status === 204) return { data: null, response: res };

  // 에러 응답은 ProblemDetail이라 content-type이 "application/problem+json"이다.
  // "application/json" 부분 문자열 검사로는 안 걸려서 data가 항상 null이 되고,
  // 백엔드가 보낸 구체적 사유(detail/code)가 전부 사라지는 버그였다.
  const contentType = res.headers.get("content-type") || "";
  const data = contentType.includes("json") ? await res.json() : null;

  if (!res.ok) {
    throw new ApiError(res.status, data?.code, data?.detail ?? data?.message);
  }
  return { data, response: res };
}
