# 회차 결과 수집기

Unity 결과 JSON을 서버의 `POST /api/runs/{runId}/episodes`로 보냅니다.

## 설치
pip install requests

## 사용법 (지금: 로그인 방식)
python collect.py --server http://localhost:8080 --run-id 1 --file ../../docs/samples/ppo-eval.json --email 이메일 --password 비밀번호

## 나중에 (A의 수집 토큰이 생기면)
python collect.py --run-id 1 --file ../../docs/samples/ppo-eval.json --token 토큰값

## 결과
- 201: 새로 저장
- 200: 전부 이미 있어서 건너뜀
- 409: 같은 회차 번호에 다른 내용 → 전체 롤백, 종료 코드 1