import json
from pathlib import Path

import requests

SERVER = "http://localhost:8080"
s = requests.Session()

# 로그인 (조회도 로그인이 필요해요)
token = s.get(f"{SERVER}/api/auth/csrf").json()["token"]
s.post(f"{SERVER}/api/auth/login",
       data={"email": "b@test.com", "password": "password123"},
       headers={"X-XSRF-TOKEN": token})

targets = {
    "summary.json": "/api/runs/1/summary",
    "comparison.json": "/api/comparisons?runA=1&runB=2",
    "dashboard.json": "/api/dashboard",
    "episodes.json": "/api/runs/1/episodes",
}

out = Path("docs/api-examples")
out.mkdir(parents=True, exist_ok=True)

for name, path in targets.items():
    res = s.get(SERVER + path)
    print(f"{path} → {res.status_code}")
    with open(out / name, "w", encoding="utf-8") as f:
        json.dump(res.json(), f, ensure_ascii=False, indent=2)

print("\n[summary 미리보기]")
print(json.dumps(s.get(SERVER + "/api/runs/1/summary").json(), ensure_ascii=False, indent=2))