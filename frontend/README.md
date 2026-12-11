# GraspLab 프런트엔드

React 19 + Vite + Tailwind CSS + Recharts로 만든 GraspLab 화면입니다.

## 실행

저장소 루트에서:

```bash
npm --prefix frontend ci
npm --prefix frontend run dev      # http://localhost:5173
```

개발 서버는 `/api` 요청을 `http://localhost:8080`의 Spring Boot 백엔드로 넘깁니다 ([`vite.config.js`](vite.config.js)). 백엔드 실행 방법은 [루트 README](../README.md)를 보세요.

| 명령 | 용도 |
| --- | --- |
| `npm run dev` | 개발 서버 |
| `npm run build` | 배포용 빌드 (`dist/`) |
| `npm run lint` | Oxlint 검사 |
| `npm run preview` | 빌드 결과 미리보기 |

## 폴더 구조

```text
src/
├── api/          백엔드 API 호출 (auth, runs, episodes, models)
├── components/   공통 UI (Layout, Sidebar, Topbar, StatCard, Badge)
├── context/      로그인 상태 (AuthContext)
├── pages/        화면 (Dashboard, RunList, RunDetail, Comparison, Replay, ModelVault, Devices, Login)
├── mocks/        MSW 목 API
└── data/         장비 화면용 목 데이터
```
