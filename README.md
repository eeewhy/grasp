# GraspLab

로봇팔 집기(grasp) 실험을 등록하고, Unity 평가 회차 결과를 모아 **성공률 요약·실험 비교·영상 리플레이**를 보는 웹 서비스입니다.

## 한눈에 보기

| 구성 | 기술 | 위치 |
| --- | --- | --- |
| 백엔드 | Spring Boot 4 · Java 17 · Spring Security · JPA | [`src/`](src) |
| DB | PostgreSQL · Flyway 마이그레이션 | [`src/main/resources/db/migration/`](src/main/resources/db/migration) |
| 프런트엔드 | React 19 · Vite · Tailwind CSS · Recharts | [`frontend/`](frontend) |
| 회차 수집기 | Python (`requests`) | [`tools/collector/`](tools/collector) |
| 비교 영상 편집기 | Python 로컬 서버 · FFmpeg | [`tools/video-editor/`](tools/video-editor) |

```text
grasp/
├── src/
│   ├── main/java/com/example/grasp/
│   │   ├── controller/   REST API (인증, 사용자, 실험, 회차, 결과, 비교, 모델, 첨부)
│   │   ├── service/      비즈니스 로직
│   │   ├── repository/   JPA 리포지토리
│   │   ├── domain/       엔티티·enum
│   │   ├── dto/          요청·응답 형식
│   │   ├── security/     세션·API 토큰 인증
│   │   ├── storage/      업로드 파일 저장
│   │   ├── exception/    공통 오류 응답
│   │   └── config/       보안 설정
│   ├── main/resources/   application.yml, Flyway SQL
│   ├── test/             테스트 (비교 API REST Docs 포함)
│   └── docs/asciidoc/    REST Docs 원본
├── frontend/             React 화면
├── tools/
│   ├── collector/        Unity 결과 JSON → 서버 업로드
│   ├── video-editor/     두 영상을 나란히 붙이는 편집기
│   └── scripts/          개발용 일회성 스크립트
└── docs/
    ├── TEAM_SETUP.md     팀원 설치·실행 상세 안내 (Windows)
    ├── samples/          회차 JSON 샘플
    ├── api-examples/     API 응답 예시
    └── archive/          지난 작업 안내 (참고용)
```

## DB 구조

Flyway가 서버 첫 실행 때 [`V1__init.sql`](src/main/resources/db/migration/V1__init.sql)로 테이블을 만듭니다.

| 테이블 | 내용 |
| --- | --- |
| `users` | 회원, 역할, 수집기용 API 토큰 |
| `runs` | 실험 (학습/평가 구분, 평가 조건, 상태) |
| `episodes` | 실험의 회차별 결과 (성공 여부, 실패 유형, 영상 연결) |
| `models` | 정책 모델 파일 |
| `attachments` | 실험 첨부 파일 (영상 등) |

## 빠르게 실행하기

필요한 것: **JDK 17**, **PostgreSQL**, **Node.js 24**. 영상 편집기를 쓰려면 Python 3.10 이상과 FFmpeg도 필요합니다.
Windows 기준 자세한 순서와 문제 해결은 [docs/TEAM_SETUP.md](docs/TEAM_SETUP.md)에 있습니다.

**1. DB 만들기** (한 번만)

```bash
createuser -h localhost -U postgres --pwprompt grasp_dev
createdb   -h localhost -U postgres --owner=grasp_dev grasp_dev
```

**2. 백엔드 실행** (`localhost:8080`)

```bash
export SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/grasp_dev
export SPRING_DATASOURCE_USERNAME=grasp_dev
export SPRING_DATASOURCE_PASSWORD=비밀번호
./gradlew bootRun        # Windows: .\gradlew.bat bootRun
```

환경 변수를 안 주면 `localhost:5432/grasp` DB에 `grasp`/`grasp` 계정으로 접속합니다.

**3. 프런트엔드 실행** (`localhost:5173`)

```bash
npm --prefix frontend ci
npm --prefix frontend run dev
```

Vite가 `/api` 요청을 백엔드로 넘겨 줍니다. 브라우저에서 <http://localhost:5173/#/login>을 열어 회원가입 후 로그인하세요.

**4. (선택) 영상 편집기** (`127.0.0.1:18124`)

```bash
python tools/video-editor/server.py
```

## 주요 API

| 기능 | 엔드포인트 |
| --- | --- |
| 인증 | `GET /api/auth/csrf`, `POST /api/auth/login`, `GET /api/auth/me` |
| 회원·토큰 | `POST /api/users`, `POST·DELETE /api/users/me/token` |
| 실험 | `GET·POST /api/runs`, `GET·PATCH·DELETE /api/runs/{runId}` |
| 회차 | `GET·POST /api/runs/{runId}/episodes`, `GET·PATCH .../episodes/{episodeNo}` |
| 결과 | `GET /api/runs/{runId}/summary`, `GET /api/dashboard` |
| 비교 | `GET /api/comparisons?runA=1&runB=2` |
| 모델 | `GET·POST /api/models`, `GET·PATCH·DELETE /api/models/{modelId}`, `GET .../file` |
| 첨부 | `GET·POST /api/runs/{runId}/attachments`, `GET /api/attachments/{id}/file`, `DELETE /api/attachments/{id}` |
| 모니터링 | `/actuator/health`, `/actuator/prometheus` |

비교 API 문서는 `./gradlew test asciidoctor`로 만들 수 있고, 실행 JAR에서는 `/docs/index.html`로 볼 수 있습니다.

## 개발용 스크립트

저장소 루트에서 실행합니다. 서버가 켜져 있어야 하는 스크립트도 있습니다.

| 스크립트 | 하는 일 |
| --- | --- |
| [`tools/collector/collect.py`](tools/collector) | Unity 회차 JSON을 서버로 업로드 |
| `tools/scripts/signup.py` | 테스트 계정 회원가입 |
| `tools/scripts/make_samples.py` | `docs/samples/`에 샘플 평가 JSON 생성 |
| `tools/scripts/save_examples.py` | 실행 중인 서버 응답을 `docs/api-examples/`에 저장 |
