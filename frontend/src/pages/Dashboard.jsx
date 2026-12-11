import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FlaskConical, Target, PlayCircle, Layers, ArrowUpRight, Info, KeyRound, RefreshCw } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import Layout from "../components/Layout";
import StatCard from "../components/StatCard";
import Badge from "../components/Badge";
import { getDashboard } from "../api/runs";
import { issueCollectorToken, revokeCollectorToken } from "../api/auth";
import { ApiError } from "../api/client";
import { useI18n } from "../i18n";

const REFRESH_MS = 10_000;

// Tailwind: className은 전부 Tailwind 유틸리티. "card", "page-title", "tag-mvp" 같은 단어형 클래스는
// 순수 CSS가 아니라 src/index.css의 @layer components에서 @apply로 정의한 Tailwind 조합임.
export default function Dashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState("");
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [refreshedAt, setRefreshedAt] = useState(null);
  const { t } = useI18n();

  const [collectorToken, setCollectorToken] = useState(null);
  const [tokenBusy, setTokenBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await getDashboard();
      setDashboard(data);
      setRefreshedAt(new Date());
      setError("");
    } catch {
      setError(t("dash.loadError"));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // 자동 갱신(10초). 켜 둔 동안만 폴링하고, 화면을 떠나면 타이머를 정리한다.
  useEffect(() => {
    if (!autoRefresh) return undefined;
    const timer = window.setInterval(load, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [autoRefresh, load]);

  async function handleIssueToken() {
    setTokenBusy(true);
    setError("");
    try {
      const res = await issueCollectorToken();
      setCollectorToken(res.token);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("dash.token.issueError"));
    } finally {
      setTokenBusy(false);
    }
  }

  async function handleRevokeToken() {
    if (!window.confirm(t("dash.token.revokeConfirm"))) return;
    setTokenBusy(true);
    setError("");
    try {
      await revokeCollectorToken();
      setCollectorToken(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("dash.token.revokeError"));
    } finally {
      setTokenBusy(false);
    }
  }

  const successBars = (dashboard?.recentRuns ?? []).map((r) => ({
    name: r.name,
    successRate: Number((r.successRate * 100).toFixed(1)),
  }));

  return (
    <Layout crumbs={[t("dash.crumb.overview"), t("dash.crumb.main")]}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title">{t("dash.title")}</h1>
          <p className="page-subtitle">{t("dash.subtitle")}</p>
        </div>
        <div className="flex items-center gap-2.5">
          {refreshedAt && (
            <span className="text-[11.5px] text-muted">
              {t("dash.refreshedAt", { time: refreshedAt.toLocaleTimeString() })}
            </span>
          )}
          <label className="flex items-center gap-2 rounded-lg border border-border bg-elevated px-3 py-2 text-[12.5px] text-muted">
            <input type="checkbox" checked={autoRefresh} onChange={(e) => setAutoRefresh(e.target.checked)} />
            <span>{t("dash.autoRefresh")}</span>
          </label>
          <button className="icon-btn" onClick={load} title={t("dash.refreshNow")} aria-label={t("dash.refreshNow")}>
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {error && <div className="empty-note mb-4"><Info size={14} />{error}</div>}

      {dashboard && (
        <div className="flex flex-wrap gap-4">
          <StatCard icon={FlaskConical} label={t("dash.stat.runs")} value={dashboard.runCount} tone="accent" />
          <StatCard icon={Target} label={t("dash.stat.successRate")} value={`${(dashboard.overallSuccessRate * 100).toFixed(1)} %`} tone="success" />
          <StatCard icon={PlayCircle} label={t("dash.stat.collecting")} value={dashboard.collectingCount} tone="info" />
          <StatCard icon={Layers} label={t("dash.stat.episodes")} value={dashboard.totalEpisodes} tone="warning" />
        </div>
      )}

      <div className="card mt-[18px]">
        <div className="card-title-group mb-2">
          <KeyRound size={15} />
          <span className="card-title">{t("dash.token.title")}</span>
        </div>
        <p className="card-sub mb-3">
          {t("dash.token.desc1")} <code>POST /api/runs/{"{id}"}/episodes</code>{t("dash.token.desc2")}
        </p>
        {collectorToken ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <input className="flex-1 rounded-lg border border-border bg-elevated-2 px-3 py-2 font-mono text-[12.5px] text-text outline-none" readOnly value={collectorToken} onFocus={(e) => e.target.select()} />
              <button className="btn-ghost" onClick={handleRevokeToken} disabled={tokenBusy}>{t("dash.token.revoke")}</button>
            </div>
            <div className="text-[11.5px] text-muted">{t("dash.token.once")} <code>Authorization: Bearer {"{token}"}</code></div>
          </div>
        ) : (
          <button className="btn-primary" onClick={handleIssueToken} disabled={tokenBusy}>
            <KeyRound size={14} /> {tokenBusy ? t("dash.token.issuing") : t("dash.token.issue")}
          </button>
        )}
      </div>

      <div className="card mt-[18px]">
        <div className="card-header">
          <div className="card-title-group">
            <span className="tag-mvp">MVP</span>
            <span className="card-title">{t("dash.chart.title")}</span>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={successBars} margin={{ top: 4, right: 10, left: -10, bottom: 0 }}>
            <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" tick={{ fill: "var(--color-muted)", fontSize: 11 }} />
            <YAxis tick={{ fill: "var(--color-muted)", fontSize: 11 }} unit="%" />
            <Tooltip contentStyle={{ background: "var(--color-elevated-2)", border: "1px solid var(--color-border)", borderRadius: 8, fontSize: 12 }} />
            <Bar dataKey="successRate" name={t("dash.chart.series")} fill="var(--color-accent-strong)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="card mt-[18px]">
        <div className="card-header">
          <div className="card-title-group">
            <span className="tag-mvp">MVP</span>
            <span className="card-title">{t("dash.recent.title")}</span>
            <span className="card-sub ml-1.5">{t("dash.recent.sub")}</span>
          </div>
          <Link to="/runs" className="icon-btn">
            {t("dash.recent.all")} <ArrowUpRight size={14} />
          </Link>
        </div>

        <div className="scroll-x">
          <table>
            <thead>
              <tr>
                <th>{t("table.name")}</th>
                <th>{t("table.kind")}</th>
                <th>{t("table.method")}</th>
                <th>{t("table.episodes")}</th>
                <th>{t("table.successRate")}</th>
                <th>{t("table.status")}</th>
                <th>{t("table.createdAt")}</th>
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
    </Layout>
  );
}
