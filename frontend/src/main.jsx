import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// 개발 중 API 에러 화면을 테스트하기 위한 MSW 모킹.
// 기본은 꺼져 있고, ?mock=episodes-fail로 한 번 들어오면 localStorage에 남아
// 새로고침해도 유지된다. ?mock=off로 끈다. 프로덕션 빌드에서는 아예 동작하지 않는다.
async function enableMocking() {
  if (!import.meta.env.DEV) return;
  const params = new URLSearchParams(window.location.search);
  if (params.get("mock") === "episodes-fail") {
    localStorage.setItem("mswMockEpisodesFail", "1");
  } else if (params.get("mock") === "off") {
    localStorage.removeItem("mswMockEpisodesFail");
  }
  if (localStorage.getItem("mswMockEpisodesFail") !== "1") return;

  const { worker } = await import("./mocks/browser");
  return worker.start({ onUnhandledRequest: "bypass" });
}

enableMocking().then(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
});
