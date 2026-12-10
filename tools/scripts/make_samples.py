import json
import random
from datetime import datetime, timedelta
from pathlib import Path

random.seed(42)

START_POSITIONS = [
    f"{random.uniform(-15, 15):.1f},0.0,{random.uniform(20, 35):.1f}"
    for _ in range(30)
]

def make_episodes(success_count, start_time):
    success_nos = set(random.sample(range(1, 31), success_count))
    failure_types = ["COLLISION", "DROP", "TIMEOUT"]
    episodes = []
    for no in range(1, 31):
        ok = no in success_nos
        if ok:
            failure = None
            reward = round(random.uniform(6, 9), 2)
            steps = random.randint(150, 300)
        else:
            failure = random.choice(failure_types)
            reward = round(random.uniform(-2, 1), 2)
            steps = 500 if failure == "TIMEOUT" else random.randint(200, 400)
        episodes.append({
            "episodeNo": no,
            "startPos": START_POSITIONS[no - 1],
            "success": ok,
            "failureType": failure,
            "rewardSum": reward,
            "steps": steps,
            "recordedAt": (start_time + timedelta(seconds=30 * no)).strftime("%Y-%m-%dT%H:%M:%S"),
        })
    return {"episodes": episodes}

def save(data, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    ok = sum(e["success"] for e in data["episodes"])
    print(f"{path}: 30회차, 성공 {ok}")

out = Path("docs/samples")
save(make_episodes(20, datetime(2026, 11, 30, 14, 0, 0)), out / "ppo-eval.json")
save(make_episodes(13, datetime(2026, 11, 30, 15, 0, 0)), out / "fixed-eval.json")