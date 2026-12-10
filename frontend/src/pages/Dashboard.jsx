import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FlaskConical, Target, PlayCircle, Layers, ArrowUpRight, Info, KeyRound } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import Layout from "../components/Layout";
import StatCard from "../components/StatCard";
import Badge from "../components/Badge";
import { getDashboard } from "../api/runs";
import { issueCollectorToken, revokeCollectorToken } from "../api/auth";
import { devices } from "../data/mockData";

// Tailwind: className은 전부 Tailwind 유틸리티. "card", "page-title", "tag-mvp" 같은 단어형 클래스는
// 순수 CSS가 아니라 src/index.css의 @layer components에서 @apply로 정의한 Tailwind 조합임.
export default function Dashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState("");

  const [collectorToken, setCollectorToken] = useState(null);
  const [tokenBusy, setTokenBusy] = useState(false);

  useEffect(() => {
    getDashboard()
      .then(setDashboard)
      .catch(() => setError("대시보드 정보를 불러오지 못했습니다."));
  }, []);

  async function handleIssueToken() {
    setTokenBusy(true);
    try {
      const res = await issueCollectorToken();
      setCollectorToken(res.token);
    } finally {
      setTokenBusy(false);
    }
  }

  async function handleRevokeToken() {
    if (!window.confirm("발급된 수집기 토큰을 폐기하시겠습니까? 폐기하면 Python 수집기가 더 이상 전송할 수 없습니다.")) return;
    setTokenBusy(true);
    try {
      await revokeCollectorToken();
      setCollectorToken(null);
    } finally {
      setTokenBusy(false);
    }
  }

  const successBars = (dashboard?.recentRuns ?? []).map((r) => ({
    name: r.name,
    successRate: Number((r.successRate * 100).toFixed(1)),
  }));

  return (
    <Layout crumbs={["개요", "메인 대시보드"]}>
      <h1 className="page-title">메인 대시보드</h1>
      <p className="page-subtitle">로봇팔 실험의 진행 현황과 성능을 한눈에 모니터링합니다.</p>

      {error && <div className="empty-note mb-4"><Info size={14} />{error}</div>}

      {dashboard && (
        <div className="flex gap-4">
          <StatCard icon={FlaskConical} label="전체 실험" value={dashboard.runCount} tone="accent" />
          <StatCard icon={Target} label="평가 성공률" value={`${(dashboard.overallSuccessRate * 100).toFixed(1)} %`} tone="success" />
          <StatCard icon={PlayCircle} label="수집 중" value={dashboard.collectingCount} tone="info" />
          <StatCard icon={Layers} label="총 회차" value={dashboard.totalEpisodes} tone="warning" />
        </div>
      )}

      <div className="card mt-[18px]">
        <div className="card-title-group mb-2">
          <KeyRound size={15} />
          <span className="card-title">수집기 연동 (Python / Unity)</span>
        </div>
        <p className="card-sub mb-3">
          Unity에서 집기 결과를 보내는 Python 수집기가 사용할 토큰입니다. 발급받은 토큰을 수집기 쪽 설정에 넣어두면, 그 토큰으로 <code>POST /api/runs/{"{id}"}/episodes</code>를 호출해 회차 결과를 전송할 수 있습니다.
        </p>
        {collectorToken ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <input className="flex-1 rounded-lg border border-border bg-elevated-2 px-3 py-2 font-mono text-[12.5px] text-text outline-none" readOnly value={collectorToken} onFocus={(e) => e.target.select()} />
              <button className="btn-ghost" onClick={handleRevokeToken} disabled={tokenBusy}>토큰 폐기</button>
            </div>
            <div className="text-[11.5px] text-muted">이 토큰은 지금만 보여집니다. 안전한 곳에 복사해두세요. 사용법: <code>Authorization: Bearer {"{token}"}</code></div>
          </div>
        ) : (
          <button className="btn-primary" onClick={handleIssueToken} disabled={tokenBusy}>
            <KeyRound size={14} /> {tokenBusy ? "발급 중..." : "토큰 발급받기"}
          </button>
        )}
      </div>

      <div className="card mt-[18px]">
        <div className="card-header">
          <div className="card-title-group">
            <span className="tag-mvp">MVP</span>
            <span className="card-title">최근 실험 성공률</span>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={successBars} margin={{ top: 4, right: 10, left: -10, bottom: 0 }}>
            <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" tick={{ fill: "var(--color-muted)", fontSize: 11 }} />
            <YAxis tick={{ fill: "var(--color-muted)", fontSize: 11 }} unit="%" />
            <Tooltip contentStyle={{ background: "var(--color-elevated-2)", border: "1px solid var(--color-border)", borderRadius: 8, fontSize: 12 }} />
            <Bar dataKey="successRate" name="성공률 (%)" fill="var(--color-accent-strong)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-[18px] grid grid-cols-[2.2fr_1fr] items-start gap-[18px] max-[1100px]:grid-cols-1">
        <div className="card">
          <div className="card-header">
            <div className="card-title-group">
              <span className="tag-mvp">MVP</span>
              <span className="card-title">최근 실험</span>
              <span className="card-sub ml-1.5">가장 최근에 생성되거나 업데이트된 실험 목록입니다.</span>
            </div>
            <Link to="/runs" className="icon-btn">
              전체 실험 보기 <ArrowUpRight size={14} />
            </Link>
          </div>

          <div className="scroll-x">
            <table>
              <thead>
                <tr>
                  <th>실험명</th>
                  <th>종류</th>
                  <th>방법</th>
                  <th>회차 수</th>
                  <th>성공률</th>
                  <th>상태</th>
                  <th>생성일</th>
                </tr>
              </thead>
              <tbody>
                {(dashboard?.recentRuns ?? []).map((r) => (
                  <tr key={r.id}>
                    <td>
                      <Link to={`/runs/${r.id}`} className="inline-flex items-center gap-1.5 font-semibold">
                        <FlaskConical size={13} /> {r.name}
                      </Link>
                    </td>
                    <td><Badge kind={r.kind} /></td>
                    <td><Badge kind={r.method} /></td>
                    <td>{r.totalEpisodes}</td>
                    <td>{(r.successRate * 100).toFixed(1)} %</td>
                    <td><Badge kind={r.status} /></td>
                    <td className="text-muted">{r.createdAt?.replace("T", " ").slice(0, 16)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title-group">
              <span className="tag-ext">확장</span>
              <span className="card-title">장치 연결 상태</span>
            </div>
          </div>
          <p className="card-sub mb-3.5">
            로봇팔 및 실험 장치의 연결 상태를 확인합니다. (확장 기능, MVP 제외 — 아직 백엔드 연동 없음)
          </p>
          <ul className="flex flex-col gap-2.5 list-none p-0 m-0">
            {devices.map((d) => (
              <li key={d.name} className="flex items-center justify-between rounded-lg border border-border bg-elevated-2 px-3 py-2.5">
                <div>
                  <div className="text-[13px] font-semibold">{d.name}</div>
                  <div className="mt-0.5 flex items-center gap-[5px] text-xs text-muted">
                    <span className={`inline-block h-[7px] w-[7px] rounded-full ${d.status === "online" ? "bg-success" : "bg-danger"}`} />
                    {d.status === "online" ? "온라인" : "오프라인"}
                  </div>
                </div>
                <button className="icon-btn">연결 보기 <ArrowUpRight size={13} /></button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Layout>
  );
}
