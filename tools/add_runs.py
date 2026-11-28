import sqlite3

conn = sqlite3.connect("data/grasp.db")
now = "2026-11-30 14:00:00.000"
sql = """
INSERT INTO runs (owner_id, name, kind, method, seed, eval_set,
                  initial_pose, env_version, created_at, updated_at)
VALUES (?, ?, 'EVAL', ?, 42, 'in-range-v1', 'home', 'env-1.0', ?, ?)
"""
conn.execute(sql, (1, "PPO 평가", "PPO", now, now))
conn.execute(sql, (1, "고정 경로 평가", "FIXED", now, now))
conn.commit()

for row in conn.execute("SELECT id, name, method FROM runs"):
    print(row)
conn.close()