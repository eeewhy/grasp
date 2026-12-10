// 공통 fetch 래퍼. 백엔드는 세션(쿠키) 로그인 + CSRF 쿠키 방식이라
// 모든 요청에 credentials: "same-origin"이 필요하고, GET이 아닌 요청에는
// XSRF-TOKEN 쿠키 값을 X-XSRF-TOKEN 헤더로 같이 보내야 한다.

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export class ApiError extends Error {
  constructor(status, code, detail) {
    super(detail || `요청에 실패했습니다. (${status})`);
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

export async function apiFetch(path, { method = "GET", body, headers = {} } = {}) {
  const needsCsrf = !SAFE_METHODS.has(method);
  if (needsCsrf) await ensureCsrfCookie();

  const finalHeaders = { ...headers };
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

  if (res.status === 204) return null;

  // 에러 응답은 ProblemDetail이라 content-type이 "application/problem+json"이다.
  // "application/json" 부분 문자열 검사로는 안 걸려서 data가 항상 null이 되고,
  // 백엔드가 보낸 구체적 사유(detail/code)가 전부 사라지는 버그였다.
  const contentType = res.headers.get("content-type") || "";
  const data = contentType.includes("json") ? await res.json() : null;

  if (!res.ok) {
    throw new ApiError(res.status, data?.code, data?.detail ?? data?.message);
  }
  return data;
}
