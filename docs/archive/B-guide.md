# B 담당 안내: 회차 수집 · 결과 요약 · 실험 비교

> **보관용 문서**예요. PR #1 당시 작업 안내라서 지금 코드와 다를 수 있어요. 현재 실행 방법은 [루트 README](../../README.md)를 보세요.

> 브랜치 `feature/b-episodes` (PR #1). 서버 코드는 기본 동작까지 만들어져 있고, 아래 "B가 할 일"이 남아 있습니다.

## 1. 이미 만들어진 것 (PR #1)

| 계층 | 파일 | 역할 |
|---|---|---|
| Controller | `controller/EpisodeController` | 회차 수집·목록·단건·영상 연결 |
| | `controller/RunResultController` | 결과 요약, 대시보드 |
| | `controller/ComparisonController` | 두 실험 비교 |
| Service | `service/EpisodeService` | 중복·충돌 판단, 묶음 트랜잭션 |
| | `service/RunResultService` | 성공률·평균·실패 유형 집계 |
| | `service/ComparisonService` | 조건 일치 검사 |
| Repository | `repository/EpisodeRepository` | 회차 조회, 집계 `@Query` |
| Domain | `domain/Episode` | `sameContent`, `linkVideo` |
| DTO | `dto/episode`, `dto/result`, `dto/comparison` | 요청·응답 형식 |

### API

| 메서드 | URI | 성공 | 실패 |
|---|---|---|---|
| POST | `/api/runs/{runId}/episodes` | 201 새로 저장 / 200 전부 동일 재전송 | 400, 401, 403, 404, 409 |
| GET | `/api/runs/{runId}/episodes?success=false&failureType=DROP` | 200 | 400, 403, 404 |
| GET | `/api/runs/{runId}/episodes/{episodeNo}` | 200 | 403, 404 |
| PATCH | `/api/runs/{runId}/episodes/{episodeNo}` `{"videoAttachmentId":1}` | 200 | 400, 403, 404 |
| GET | `/api/runs/{runId}/summary` | 200 | 403, 404 |
| GET | `/api/dashboard` | 200 | 401 |
| GET | `/api/comparisons?runA=1&runB=2` | 200 | 400, 403, 404 |

회차 JSON 예시: [`docs/samples/sample-episodes.json`](../samples/sample-episodes.json)

## 2. 핵심 규칙 (발표 질의응답에서 설명할 부분)

- **중복 재전송**: `(run_id, episode_no)` 고유키. 같은 번호에 같은 내용이면 건너뛰고(200), 다른 내용이면 409.
- **롤백**: `EpisodeService.ingest`가 `@Transactional`이라 묶음 중 하나라도 409가 나면 같은 묶음의 다른 회차도 저장되지 않음.
- **소유권**: 모든 메서드가 `RunService.requireOwnedRun(runId, userId)`를 먼저 호출 → 없으면 404, 남의 실험이면 403.
- **검증**: `EpisodeItem`의 `@NotNull`, `@Min`, 그리고 "실패면 failureType 필수, 성공이면 없어야 함" `@AssertTrue`.
- **비교 공정성**: `kind`(둘 다 EVAL), `evalSet`, `initialPose`, `envVersion`, `seed`가 모두 같아야 `comparable=true`. 다르면 `mismatches`에 항목이 담김.

## 3. B가 할 일

| 순서 | 할 일 | 선행 조건 | 완료 기준 |
|---|---|---|---|
| 1 | PR #1 코드 읽고 로컬에서 실행해 보기 | - | 위 API를 직접 호출해 봄 |
| 2 | Unity 평가 결과를 `sample-episodes.json` 형식으로 저장 | - | 실제 회차 JSON 1건 |
| 3 | Python 수집기 작성 (JSON 읽기 → `POST /api/runs/{id}/episodes`) | A의 수집 토큰 | 같은 파일 두 번 보내면 201 → 200 |
| 4 | 실패 회차 영상 올리기 → 회차에 연결 | A의 첨부 업로드 API | `GET .../episodes/{no}`에 `videoUrl` 표시 |
| 5 | C에게 응답 JSON 예시 전달 (summary, comparisons, dashboard) | - | C가 화면 목업 시작 |
| 6 | 합동 테스트 | A의 실험 등록 API | 실험 등록 → 수집 → 요약 → 비교 |
| 7 | 고정 경로 30회, PPO 30회 평가 데이터 수집 | 3 | 비교 화면에서 두 실험 비교 |

## 4. 로컬 테스트 방법 (A의 실험 등록 API가 생기기 전)

1. 서버 실행 후 회원가입·로그인 (`POST /api/users`, `POST /api/auth/login`)
2. `POST /api/runs`로 실험을 등록 (당시에는 SQLite 파일에 직접 넣었지만, 지금은 PostgreSQL과 실험 등록 API를 써요)
3. 로그인 세션으로 `POST /api/runs/1/episodes` 호출 (헤더 `X-XSRF-TOKEN`에 `GET /api/auth/csrf`의 token)

## 5. 이클립스에서 주의

`@PathVariable("runId")`, `@RequestParam(name = "success")`, `@Param("runId")`처럼 **이름을 꼭 적어 주세요.** 이클립스 컴파일러 설정에 따라 파라미터 이름이 빠지면 실행 중 오류가 납니다.
