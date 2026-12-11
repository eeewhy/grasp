import requests

s = requests.Session()
token = s.get("http://localhost:8080/api/auth/csrf").json()["token"]
res = s.post(
    "http://localhost:8080/api/users",
    json={
        "email": "b@test.com",
        "password": "password123",
        "passwordConfirm": "password123",
        "nickname": "tester",
    },
    headers={"X-XSRF-TOKEN": token},
)
print(res.status_code, res.text)