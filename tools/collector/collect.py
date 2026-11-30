import argparse
import json
import sys

import requests


def get_csrf(session, server):
    # 서버에서 "입장권(CSRF 토큰)" 받기
    res = session.get(f"{server}/api/auth/csrf")
    res.raise_for_status()
    return res.json()["token"]


def login(session, server, email, password):
    token = get_csrf(session, server)
    res = session.post(
        f"{server}/api/auth/login",
        data={"email": email, "password": password},   # 폼 형식
        headers={"X-XSRF-TOKEN": token},
    )
    if res.status_code != 200:
        print(f"로그인 실패 ({res.status_code}): {res.text}")
        sys.exit(1)
    print("로그인 성공")


def main():
    p = argparse.ArgumentParser(description="회차 결과 JSON을 서버로 보내는 수집기")
    p.add_argument("--server", default="http://localhost:8080")
    p.add_argument("--run-id", type=int, required=True)
    p.add_argument("--file", required=True)
    p.add_argument("--email")
    p.add_argument("--password")
    p.add_argument("--token", help="수집 토큰 (POST /api/users/me/token 으로 발급)")
    args = p.parse_args()

    with open(args.file, encoding="utf-8") as f:
        body = json.load(f)

    session = requests.Session()   # 쿠키(로그인 상태)를 계속 유지
    headers = {}

    if args.token:
        headers["Authorization"] = f"Bearer {args.token}"
    else:
        if not (args.email and args.password):
            print("--email, --password 또는 --token 이 필요해요")
            sys.exit(1)
        login(session, args.server, args.email, args.password)
        headers["X-XSRF-TOKEN"] = get_csrf(session, args.server)  # 로그인 후 다시 받기

    url = f"{args.server}/api/runs/{args.run_id}/episodes"
    res = session.post(url, json=body, headers=headers)

    print(f"상태 코드: {res.status_code}")
    if res.status_code in (200, 201):
        r = res.json()
        print(f"받음 {r['received']} / 새로 저장 {r['created']} / 건너뜀 {r['skipped']}")
    elif res.status_code == 401:
        print("토큰이 틀렸거나 만료됐어요. 토큰을 새로 받아 주세요.")
        sys.exit(1)
    elif res.status_code == 409:
        print("충돌: " + res.json().get("detail", res.text))
        sys.exit(1)
    else:
        print(res.text)
        sys.exit(1)


if __name__ == "__main__":
    main()