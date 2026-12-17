# 회차 결과 수집기

시뮬레이터 평가 결과 JSON을 서버의 `POST /api/runs/{runId}/episodes`로 보냅니다.

## 설치
```
pip install requests
```

## 사용법 1: 토큰 방식 (추천)

1. 웹에서 로그인한 상태로 `POST /api/users/me/token` 을 호출해 토큰을 받아요.
   토큰은 `grasp_` 로 시작하고 **한 번만** 보여 줘요. 다시 받으면 이전 토큰은 못 써요.
2. 수집기를 실행해요.

```
python collect.py --run-id 1 --file ../../docs/samples/ppo-eval.json --token grasp_내토큰
```

토큰은 코드나 커밋에 넣지 않아요.

## 사용법 2: 로그인 방식

```
python collect.py --run-id 1 --file ../../docs/samples/ppo-eval.json --email 이메일 --password 비밀번호
```

## 결과
- 201: 새로 저장
- 200: 전부 이미 있어서 건너뜀
- 401: 토큰이 틀렸거나 만료됨 → 토큰을 새로 받기
- 409: 같은 회차 번호에 다른 내용 → 전체 롤백, 종료 코드 1