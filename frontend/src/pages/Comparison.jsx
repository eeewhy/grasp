import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeftRight, Info, AlertTriangle, X, Play, Layers, PieChart as PieIcon, Film, CheckCircle2, Radar as RadarIcon, ScatterChart as ScatterIcon, SlidersHorizontal, Printer } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  ScatterChart, Scatter, ZAxis, Cell,
} from "recharts";
import Layout from "../components/Layout";
import { listRuns, compareRuns, getRunSummary } from "../api/runs";
import { attachmentFileUrl, listEpisodes } from "../api/episodes";
import { ApiError } from "../api/client";
import { useI18n } from "../i18n";
import { diffConfigs, formatConfigValue } from "../utils/config";

// 조건 항목 이름은 i18n 사전(field.*)에서 가져온다.
const CONDITION_FIELDS = ["evalSet", "initialPose", "envVersion", "seed"];
const KNOWN_FIELDS = ["kind", ...CONDITION_FIELDS];
const FAIL_COLOR = { COLLISION: "var(--color-danger)", DROP: "var(--color-info)", TIMEOUT: "var(--color-muted)" };

function higherBetterScore(valueA, valueB, value) {
  const max = Math.max(valueA, valueB) || 1;
  return (value / max) * 100;
}

function lowerBetterScore(valueA, valueB, value) {
  const max = Math.max(valueA, valueB) || 1;
  return (1 - value / max) * 100;
}

function rewardStdDev(episodes) {
  if (!episodes.length) return 0;
  const mean = episodes.reduce((sum, e) => sum + e.rewardSum, 0) / episodes.length;
  const variance = episodes.reduce((sum, e) => sum + (e.rewardSum - mean) ** 2, 0) / episodes.length;
  return Math.sqrt(variance);
}

function parseStartPos(startPos) {
  const [x, , z] = startPos.split(",").map(Number);
  return { x, z };
}

function wilsonInterval(successes, total) {
  if (!total) return { lower: 0, upper: 0 };
  const z = 1.96;
  const p = successes / total;
  const denom = 1 + (z * z) / total;
  const center = p + (z * z) / (2 * total);
  const margin = z * Math.sqrt((p * (1 - p)) / total + (z * z) / (4 * total * total));
  return { lower: Math.max(0, (center - margin) / denom), upper: Math.min(1, (center + margin) / denom) };
}

// Tailwind: className은 전부 Tailwind 유틸리티. "card", "page-title" 같은 단어형 클래스는
// 순수 CSS가 아니라 src/index.css의 @layer components에서 @apply로 정의한 Tailwind 조합임.
export default function Comparison() {
  const [runs, setRuns] = useState([]);
  const [runAId, setRunAId] = useState("");
  const [runBId, setRunBId] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [showWarning, setShowWarning] = useState(true);
  const [loading, setLoading] = useState(false);
  const [episodeLists, setEpisodeLists] = useState(null);
  const [runSummaries, setRunSummaries] = useState({});
  const { t } = useI18n();

  const fieldLabel = (field) => (KNOWN_FIELDS.includes(field) ? t(`field.${field}`) : field);

  useEffect(() => {
    listRuns({ archived: false })
      .then((data) => {
        setRuns(data);
        if (data.length > 0) setRunAId(String(data[0].id));
        if (data.length > 1) setRunBId(String(data[1].id));
      })
      .catch(() => setError(t("runs.loadError")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (runs.length === 0) return;
    // 매트릭스용 집계. 일부가 실패하면 그 run만 빠지고 나머지는 그대로 보여준다.
    Promise.all(runs.map((r) => getRunSummary(r.id).then((summary) => [r.id, summary]).catch(() => null)))
      .then((pairs) => {
        const ok = pairs.filter(Boolean);
        setRunSummaries(Object.fromEntries(ok));
        if (ok.length < runs.length) setError(t("compare.matrixPartial"));
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runs]);

  useEffect(() => {
    if (!result) return;
    let active = true;
    Promise.all([listEpisodes(result.runA.id), listEpisodes(result.runB.id)])
      .then(([a, b]) => {
        if (active) setEpisodeLists({ result, a: a.items, b: b.items });
      })
      .catch(() => {
        if (active) setEpisodeLists({ result, error: t("compare.outcome.loadError") });
      });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  const currentEpisodes = episodeLists?.result === result ? episodeLists : null;
  const episodesA = currentEpisodes?.a ?? [];
  const episodesB = currentEpisodes?.b ?? [];

  async function handleCompare() {
    if (!runAId || !runBId) return;
    setError("");
    setLoading(true);
    setShowWarning(true);
    try {
      const res = await compareRuns(runAId, runBId);
      setResult(res);
    } catch (err) {
      setResult(null);
      setError(err instanceof ApiError ? err.message : t("compare.error"));
    } finally {
      setLoading(false);
    }
  }

  const failureBars = result
    ? Array.from(new Set([...Object.keys(result.runA.summary.failureCounts), ...Object.keys(result.runB.summary.failureCounts)])).map((key) => ({
        name: key,
        a: result.runA.summary.failureCounts[key] ?? 0,
        b: result.runB.summary.failureCounts[key] ?? 0,
      }))
    : [];

  const mismatchMap = result ? Object.fromEntries(result.mismatches.map((m) => [m.field, m])) : {};

  const conditionScore = result
    ? Math.round(((CONDITION_FIELDS.length - result.mismatches.length) / CONDITION_FIELDS.length) * 100)
    : null;
  const scoreTone =
    conditionScore === 100 ? "bg-success/10 text-success" : conditionScore >= 50 ? "bg-warning/10 text-warning" : "bg-danger/10 text-danger";

  const ciA = result ? wilsonInterval(result.runA.summary.successCount, result.runA.summary.totalEpisodes) : null;
  const ciB = result ? wilsonInterval(result.runB.summary.successCount, result.runB.summary.totalEpisodes) : null;
  const ciOverlap = ciA && ciB ? !(ciA.upper < ciB.lower || ciB.upper < ciA.lower) : null;

  const radarData = result
    ? (() => {
        const stepsA = result.runA.summary.avgSteps ?? 0;
        const stepsB = result.runB.summary.avgSteps ?? 0;
        const rewardA = result.runA.summary.avgReward ?? 0;
        const rewardB = result.runB.summary.avgReward ?? 0;
        const stdA = rewardStdDev(episodesA);
        const stdB = rewardStdDev(episodesB);
        return [
          { metric: t("compare.radar.success"), A: result.runA.summary.successRate * 100, B: result.runB.summary.successRate * 100 },
          { metric: t("compare.radar.speed"), A: lowerBetterScore(stepsA, stepsB, stepsA), B: lowerBetterScore(stepsA, stepsB, stepsB) },
          { metric: t("compare.radar.reward"), A: higherBetterScore(rewardA, rewardB, rewardA), B: higherBetterScore(rewardA, rewardB, rewardB) },
          { metric: t("compare.radar.stability"), A: lowerBetterScore(stdA, stdB, stdA), B: lowerBetterScore(stdA, stdB, stdB) },
        ];
      })()
    : [];

  const scatterA = episodesA.map((e) => ({ ...parseStartPos(e.startPos), color: e.success ? "var(--color-success)" : FAIL_COLOR[e.failureType] }));
  const scatterB = episodesB.map((e) => ({ ...parseStartPos(e.startPos), color: e.success ? "var(--color-success)" : FAIL_COLOR[e.failureType] }));

  const matrixMethods = Array.from(new Set(runs.map((r) => r.method)));
  const matrixGroups = {};
  runs.forEach((r) => {
    const key = `${r.evalSet} / ${r.initialPose} / ${r.envVersion} / seed ${r.seed}`;
    if (!matrixGroups[key]) matrixGroups[key] = {};
    const summary = runSummaries[r.id];
    if (summary) matrixGroups[key][r.method] = summary.successRate;
  });

  return (
    <Layout crumbs={[t("dash.crumb.overview"), t("nav.compare")]}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title">{t("compare.title")}</h1>
          <p className="page-subtitle">{t("compare.subtitle")}</p>
        </div>
        {result && (
          // 브라우저 인쇄 대화상자에서 "PDF로 저장"을 고르면 그대로 리포트가 된다.
          <button className="icon-btn no-print" onClick={() => window.print()}>
            <Printer size={14} /> {t("compare.print")}
          </button>
        )}
      </div>

      {/* 인쇄에서만 보이는 리포트 머리글 — 화면에는 나오지 않는다 */}
      {result && (
        <div className="print-only mb-4 border-b border-border pb-3">
          <div className="text-[17px] font-bold">{t("compare.report.title")}</div>
          <div className="mt-1 text-[12.5px] text-muted">
            {t("compare.report.runs", { a: result.runA.name, b: result.runB.name })}
          </div>
          <div className="text-[12.5px] text-muted">
            {t("compare.report.generated", { when: new Date().toLocaleString() })}
            {conditionScore !== null && ` · ${t("compare.cond.score", { score: conditionScore })}`}
          </div>
        </div>
      )}

      <div className="no-print mb-4 flex items-center gap-3.5 max-[1100px]:flex-wrap">
        <div className="flex flex-1 items-center gap-2.5 rounded-[9px] border border-border bg-elevated px-3.5 py-2.5">
          <span className="whitespace-nowrap rounded-[5px] bg-accent/10 px-2 py-[3px] text-[11px] font-bold text-accent-strong">{t("compare.runA")}</span>
          <select className="flex-1 border-none bg-transparent text-sm text-text outline-none" value={runAId} aria-label={t("compare.runA")} onChange={(e) => setRunAId(e.target.value)}>
            {runs.map((r) => (
              <option key={r.id} value={r.id}>{r.name} ({r.method})</option>
            ))}
          </select>
        </div>
        <ArrowLeftRight size={18} color="var(--color-muted)" />
        <div className="flex flex-1 items-center gap-2.5 rounded-[9px] border border-border bg-elevated px-3.5 py-2.5">
          <span className="whitespace-nowrap rounded-[5px] bg-blue-500/15 px-2 py-[3px] text-[11px] font-bold text-info">{t("compare.runB")}</span>
          <select className="flex-1 border-none bg-transparent text-sm text-text outline-none" value={runBId} aria-label={t("compare.runB")} onChange={(e) => setRunBId(e.target.value)}>
            {runs.map((r) => (
              <option key={r.id} value={r.id}>{r.name} ({r.method})</option>
            ))}
          </select>
        </div>
        <button className="btn-primary" onClick={handleCompare} disabled={loading}>
          <Play size={14} /> {loading ? t("compare.comparing") : t("compare.compare")}
        </button>
      </div>

      {error && <div className="empty-note mb-4"><Info size={14} />{error}</div>}

      {result && !result.comparable && showWarning && (
        <div className="mb-[18px] flex items-center gap-2.5 rounded-[9px] border border-warning/35 bg-warning/10 px-4 py-3 text-[13.5px] text-warning">
          <AlertTriangle size={16} />
          <span className="flex-1">
            {t("compare.mismatchWarn", { fields: result.mismatches.map((m) => fieldLabel(m.field)).join(", ") })}
          </span>
          <button className="no-print flex cursor-pointer border-none bg-transparent text-warning" title={t("compare.dismiss")} aria-label={t("compare.dismiss")} onClick={() => setShowWarning(false)}><X size={15} /></button>
        </div>
      )}

      {result && (
        <>
          <EpisodeOutcomeChanges
            key={`${result.runA.id}-${result.runB.id}`}
            result={result}
            episodeLists={currentEpisodes}
          />
          <div className="grid grid-cols-[1.3fr_1fr] items-start gap-[18px] max-[1100px]:grid-cols-1">
            <div className="card">
              <div className="card-title-group mb-3">
                <Layers size={15} />
                <span className="card-title">{t("compare.metrics.title")}</span>
                <span className="card-sub">{t("compare.metrics.sub")}</span>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>{t("compare.col.metric")}</th>
                    <th><span className="mr-1 inline-block h-2 w-2 rounded-full bg-accent-strong" /> {result.runA.name}</th>
                    <th><span className="mr-1 inline-block h-2 w-2 rounded-full bg-info" /> {result.runB.name}</th>
                    <th>{t("compare.col.diff")}</th>
                  </tr>
                </thead>
                <tbody>
                  <MetricRow label={t("table.successRate")} a={`${(result.runA.summary.successRate * 100).toFixed(1)} %`} b={`${(result.runB.summary.successRate * 100).toFixed(1)} %`} diff={`${((result.runA.summary.successRate - result.runB.summary.successRate) * 100).toFixed(1)} pp`} />
                  <MetricRow label={t("compare.metric.successCount")} a={`${result.runA.summary.successCount} / ${result.runA.summary.totalEpisodes}`} b={`${result.runB.summary.successCount} / ${result.runB.summary.totalEpisodes}`} diff={`${result.runA.summary.successCount - result.runB.summary.successCount}`} />
                  <MetricRow label={t("detail.avgSteps")} a={result.runA.summary.avgSteps?.toFixed(1) ?? "—"} b={result.runB.summary.avgSteps?.toFixed(1) ?? "—"} diff={result.runA.summary.avgSteps != null && result.runB.summary.avgSteps != null ? (result.runA.summary.avgSteps - result.runB.summary.avgSteps).toFixed(1) : "—"} />
                  <MetricRow label={t("compare.metric.avgReward")} a={result.runA.summary.avgReward?.toFixed(2) ?? "—"} b={result.runB.summary.avgReward?.toFixed(2) ?? "—"} diff={result.runA.summary.avgReward != null && result.runB.summary.avgReward != null ? (result.runA.summary.avgReward - result.runB.summary.avgReward).toFixed(2) : "—"} />
                </tbody>
              </table>

              <div className={`mt-3 rounded-[9px] border px-3.5 py-2.5 text-[12.5px] ${ciOverlap ? "border-warning/35 bg-warning/10 text-warning" : "border-success/35 bg-success/10 text-success"}`}>
                <div className="font-bold">{t("compare.ci.title")}</div>
                <div className="mt-1">{result.runA.name}: {(ciA.lower * 100).toFixed(1)}% ~ {(ciA.upper * 100).toFixed(1)}%</div>
                <div>{result.runB.name}: {(ciB.lower * 100).toFixed(1)}% ~ {(ciB.upper * 100).toFixed(1)}%</div>
                <div className="mt-1">
                  {ciOverlap ? t("compare.ci.overlap") : t("compare.ci.noOverlap")}
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div className="card-title-group">
                  <PieIcon size={15} />
                  <span className="card-title">{t("compare.fail.title")}</span>
                </div>
              </div>
              <p className="card-sub mb-2">{t("compare.fail.sub")}</p>
              <ResponsiveContainer width="100%" height={230}>
                <BarChart data={failureBars} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: "var(--color-muted)", fontSize: 11 }} />
                  <YAxis tick={{ fill: "var(--color-muted)", fontSize: 11 }} />
                  <Tooltip contentStyle={{ background: "var(--color-elevated-2)", border: "1px solid var(--color-border)", borderRadius: 8, fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="a" name={result.runA.name} fill="var(--color-accent-strong)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="b" name={result.runB.name} fill="#2563eb" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="mt-[18px] grid grid-cols-[1fr_1fr] items-start gap-[18px] max-[1100px]:grid-cols-1">
            <div className="card">
              <div className="card-title-group mb-1">
                <RadarIcon size={15} />
                <span className="card-title">{t("compare.radar.title")}</span>
              </div>
              <p className="card-sub mb-2">{t("compare.radar.sub")}</p>
              <ResponsiveContainer width="100%" height={260}>
                <RadarChart data={radarData}>
                  <PolarGrid stroke="var(--color-border)" />
                  <PolarAngleAxis dataKey="metric" tick={{ fill: "var(--color-muted)", fontSize: 11 }} />
                  <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                  <Radar name={result.runA.name} dataKey="A" stroke="var(--color-accent-strong)" fill="var(--color-accent-strong)" fillOpacity={0.25} />
                  <Radar name={result.runB.name} dataKey="B" stroke="var(--color-info)" fill="var(--color-info)" fillOpacity={0.2} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Tooltip contentStyle={{ background: "var(--color-elevated-2)", border: "1px solid var(--color-border)", borderRadius: 8, fontSize: 12 }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>

            <div className="card">
              <div className="card-title-group mb-1">
                <ScatterIcon size={15} />
                <span className="card-title">{t("compare.scatter.title")}</span>
              </div>
              <p className="card-sub mb-2">{t("compare.scatter.sub")}</p>
              <div className="grid grid-cols-2 gap-2.5 max-[700px]:grid-cols-1">
                <div>
                  <div className="mb-1 text-center text-[11.5px] font-semibold text-muted">{result.runA.name}</div>
                  <ResponsiveContainer width="100%" height={200}>
                    <ScatterChart margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
                      <XAxis type="number" dataKey="x" tick={{ fill: "var(--color-muted)", fontSize: 10 }} />
                      <YAxis type="number" dataKey="z" tick={{ fill: "var(--color-muted)", fontSize: 10 }} />
                      <ZAxis range={[40, 40]} />
                      <Scatter data={scatterA}>
                        {scatterA.map((p, i) => <Cell key={i} fill={p.color} />)}
                      </Scatter>
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
                <div>
                  <div className="mb-1 text-center text-[11.5px] font-semibold text-muted">{result.runB.name}</div>
                  <ResponsiveContainer width="100%" height={200}>
                    <ScatterChart margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
                      <XAxis type="number" dataKey="x" tick={{ fill: "var(--color-muted)", fontSize: 10 }} />
                      <YAxis type="number" dataKey="z" tick={{ fill: "var(--color-muted)", fontSize: 10 }} />
                      <ZAxis range={[40, 40]} />
                      <Scatter data={scatterB}>
                        {scatterB.map((p, i) => <Cell key={i} fill={p.color} />)}
                      </Scatter>
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-[18px] grid grid-cols-[1.3fr_1fr] items-start gap-[18px] max-[1100px]:grid-cols-1">
            <div className="card">
              <div className="card-header">
                <div className="card-title-group">
                  <Film size={15} />
                  <span className="card-title">{t("compare.video.title")}</span>
                </div>
              </div>
              <p className="card-sub mb-3">{t("compare.video.sub")}</p>
              <div className="grid grid-cols-2 gap-3.5 max-[1100px]:grid-cols-1">
                <VideoCard label={result.runA.name} videoId={result.runA.representativeVideoId} />
                <VideoCard label={result.runB.name} videoId={result.runB.representativeVideoId} />
              </div>
            </div>

            <div className="card">
              <div className="card-title-group mb-3">
                <CheckCircle2 size={15} />
                <span className="card-title">{t("compare.cond.title")}</span>
                <span className={`ml-auto rounded-[5px] px-2 py-[3px] text-[11.5px] font-bold ${scoreTone}`}>
                  {t("compare.cond.score", { score: conditionScore })}
                </span>
              </div>
              <p className="card-sub mb-2.5">{t("compare.cond.sub")}</p>
              <table>
                <thead>
                  <tr>
                    <th>{t("compare.cond.col.field")}</th>
                    <th>{result.runA.name}</th>
                    <th>{result.runB.name}</th>
                    <th>{t("compare.cond.col.match")}</th>
                  </tr>
                </thead>
                <tbody>
                  {CONDITION_FIELDS.map((field) => {
                    const match = !mismatchMap[field];
                    return (
                      <tr key={field}>
                        <td>{fieldLabel(field)}</td>
                        <td>{String(result.runA[field])}</td>
                        <td>{String(result.runB[field])}</td>
                        <td>
                          <span className={`rounded-[5px] px-2 py-[3px] text-[11.5px] font-bold ${match ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>
                            {match ? t("compare.cond.match") : t("compare.cond.mismatch")}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {result && (
        <ConfigDiff
          key={`config-${result.runA.id}-${result.runB.id}`}
          nameA={result.runA.name}
          nameB={result.runB.name}
          configA={runs.find((r) => r.id === result.runA.id)?.configJson}
          configB={runs.find((r) => r.id === result.runB.id)?.configJson}
        />
      )}

      {matrixMethods.length > 0 && (
        <div className="card mt-[18px]">
          <div className="card-title-group mb-1">
            <Layers size={15} />
            <span className="card-title">{t("compare.matrix.title")}</span>
          </div>
          <p className="card-sub mb-2.5">{t("compare.matrix.sub")}</p>
          <table>
            <thead>
              <tr>
                <th>{t("compare.matrix.col.condition")}</th>
                {matrixMethods.map((m) => <th key={m}>{m}</th>)}
              </tr>
            </thead>
            <tbody>
              {Object.entries(matrixGroups).map(([key, row]) => (
                <tr key={key}>
                  <td className="font-mono text-[11.5px]">{key}</td>
                  {matrixMethods.map((m) => (
                    <td key={m}>{row[m] != null ? `${(row[m] * 100).toFixed(1)} %` : "—"}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Layout>
  );
}

function EpisodeOutcomeChanges({ result, episodeLists }) {
  const [onlyChanged, setOnlyChanged] = useState(true);
  const { t } = useI18n();
  const canPair = result.comparable && Boolean(result.runA.evalSet?.trim());
  const a = episodeLists?.a ?? [];
  const b = episodeLists?.b ?? [];
  const byNumber = new Map(b.map((episode) => [episode.episodeNo, episode]));
  const pairs = canPair ? a.flatMap((episode) => {
    const other = byNumber.get(episode.episodeNo);
    return other ? [{ a: episode, b: other }] : [];
  }) : [];
  const changed = pairs.filter((pair) => pair.a.success !== pair.b.success);
  const rows = onlyChanged ? changed : pairs;
  const unmatched = a.length + b.length - 2 * pairs.length;

  return (
    <section className="card mb-[18px]" aria-labelledby="episode-outcomes-title">
      <h2 id="episode-outcomes-title" className="card-title mb-2">{t("compare.outcome.title")}</h2>
      {!canPair ? (
        <p className="empty-note">{t("compare.outcome.needSame")}</p>
      ) : !episodeLists ? (
        <p role="status" className="empty-note">{t("compare.outcome.loading")}</p>
      ) : episodeLists.error ? (
        <p role="alert" className="empty-note">{episodeLists.error}</p>
      ) : (
        <>
          <p className="card-sub mb-2">{t("compare.outcome.sub")}</p>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[13px]">
            <span>{t("compare.outcome.counts", { pairs: pairs.length, changed: changed.length, unmatched })}</span>
            <label className="no-print flex items-center gap-2">
              <input type="checkbox" checked={onlyChanged} onChange={(event) => setOnlyChanged(event.target.checked)} />
              {t("compare.outcome.onlyChanged")}
            </label>
          </div>
          {rows.length === 0 ? (
            <p className="empty-note">{pairs.length ? t("compare.outcome.noChanged") : t("compare.outcome.noCommon")}</p>
          ) : (
            <div className="max-h-[320px] overflow-auto">
              <table>
                <thead><tr><th>{t("detail.col.episode")}</th><th>{result.runA.name}</th><th>{result.runB.name}</th><th>{t("detail.col.video")}</th></tr></thead>
                <tbody>
                  {rows.map(({ a, b }) => (
                    <tr key={a.episodeNo}>
                      <th scope="row">#{a.episodeNo}</th>
                      <td className={a.success ? "text-success" : "text-danger"}>{a.success ? t("compare.outcome.success") : t("compare.outcome.failure")}</td>
                      <td className={b.success ? "text-success" : "text-danger"}>{b.success ? t("compare.outcome.success") : t("compare.outcome.failure")}</td>
                      <td>{a.videoUrl || b.videoUrl ? (
                        <Link
                          className="font-semibold text-accent-strong hover:underline"
                          to={{ pathname: "/replay", search: `?${new URLSearchParams({ runA: result.runA.id, runB: result.runB.id, episode: a.episodeNo })}` }}
                          aria-label={t("compare.outcome.watchAria", { no: a.episodeNo })}
                        >{t("compare.outcome.watch")}</Link>
                      ) : <span className="text-muted">{t("compare.outcome.noVideo")}</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}

/**
 * 두 실행의 실행 파라미터(config) 차이.
 *
 * 조건 일치 여부(평가 세트·초기 자세·환경 버전·시드)는 "같은 환경에서 비교했는가"를 보는 것이고,
 * 여기서는 "정책을 만든 설정이 무엇이 달랐는가"를 본다 — 성능 차이의 원인을 환경과 설정으로
 * 분리해서 보려면 둘 다 필요하다.
 */
function ConfigDiff({ nameA, nameB, configA, configB }) {
  const [onlyDiff, setOnlyDiff] = useState(true);
  const { t } = useI18n();
  const { rows, diffCount } = diffConfigs(configA, configB);
  const shown = onlyDiff ? rows.filter((row) => !row.same) : rows;

  return (
    <section className="card mt-[18px]" aria-labelledby="config-diff-title">
      <div className="card-title-group mb-1">
        <SlidersHorizontal size={15} />
        <span id="config-diff-title" className="card-title">{t("compare.config.title")}</span>
      </div>
      <p className="card-sub mb-2.5">{t("compare.config.sub")}</p>

      {rows.length === 0 ? (
        <p className="empty-note"><Info size={14} />{t("compare.config.none")}</p>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[13px]">
            <span>{t("compare.config.summary", { total: rows.length, diff: diffCount })}</span>
            <label className="no-print flex items-center gap-2">
              <input type="checkbox" checked={onlyDiff} onChange={(e) => setOnlyDiff(e.target.checked)} />
              {t("compare.config.onlyDiff")}
            </label>
          </div>
          {shown.length === 0 ? (
            <p className="empty-note"><Info size={14} />{t("compare.config.allSame")}</p>
          ) : (
            <div className="scroll-x">
              <table>
                <thead>
                  <tr>
                    <th>{t("config.key")}</th>
                    <th>{nameA}</th>
                    <th>{nameB}</th>
                    <th>{t("compare.cond.col.match")}</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((row) => (
                    <tr key={row.key}>
                      <td className="font-mono text-[12px]">{row.key}</td>
                      <td className={row.same ? "" : "font-semibold text-accent-strong"}>
                        {formatConfigValue(row.a, t("compare.config.missing"))}
                      </td>
                      <td className={row.same ? "" : "font-semibold text-info"}>
                        {formatConfigValue(row.b, t("compare.config.missing"))}
                      </td>
                      <td>
                        <span className={`rounded-[5px] px-2 py-[3px] text-[11.5px] font-bold ${row.same ? "bg-success/10 text-success" : "bg-warning/10 text-warning"}`}>
                          {row.same ? t("compare.cond.match") : t("compare.config.different")}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function MetricRow({ label, a, b, diff }) {
  return (
    <tr>
      <td>{label}</td>
      <td>{a}</td>
      <td>{b}</td>
      <td>{diff}</td>
    </tr>
  );
}

function VideoCard({ label, videoId }) {
  const { t } = useI18n();
  return (
    <div className="rounded-[9px] border border-border bg-elevated-2 p-3">
      <div className="mb-2 text-[12.5px] font-semibold">{label}</div>
      {videoId ? (
        <video className="aspect-[16/10] w-full rounded-[7px] bg-black" controls src={attachmentFileUrl(videoId)} />
      ) : (
        <div className="flex aspect-[16/10] items-center justify-center rounded-[7px] bg-black text-faint">{t("compare.video.none")}</div>
      )}
    </div>
  );
}
