import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeftRight, Info, AlertTriangle, X, Play, Layers, PieChart as PieIcon, Film, CheckCircle2, Radar as RadarIcon, ScatterChart as ScatterIcon } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  ScatterChart, Scatter, ZAxis, Cell,
} from "recharts";
import Layout from "../components/Layout";
import { listRuns, compareRuns, getRunSummary } from "../api/runs";
import { attachmentFileUrl, listEpisodes } from "../api/episodes";
import { ApiError } from "../api/client";

const FIELD_LABEL = { kind: "종류", evalSet: "평가 세트", initialPose: "초기 자세", envVersion: "환경 버전", seed: "시드" };
const CONDITION_FIELDS = ["evalSet", "initialPose", "envVersion", "seed"];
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

  useEffect(() => {
    listRuns({ archived: false }).then((data) => {
      setRuns(data);
      if (data.length > 0) setRunAId(String(data[0].id));
      if (data.length > 1) setRunBId(String(data[1].id));
    });
  }, []);

  useEffect(() => {
    if (runs.length === 0) return;
    Promise.all(runs.map((r) => getRunSummary(r.id).then((s) => [r.id, s]))).then((pairs) => {
      setRunSummaries(Object.fromEntries(pairs));
    });
  }, [runs]);

  useEffect(() => {
    if (!result) return;
    let active = true;
    Promise.all([listEpisodes(result.runA.id), listEpisodes(result.runB.id)])
      .then(([a, b]) => {
        if (active) setEpisodeLists({ result, a: a.items, b: b.items });
      })
      .catch(() => {
        if (active) setEpisodeLists({ result, error: "회차를 불러오지 못했습니다. 다시 비교해 주세요." });
      });
    return () => { active = false; };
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
      setError(err instanceof ApiError ? err.message : "비교에 실패했습니다.");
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
          { metric: "성공률", A: result.runA.summary.successRate * 100, B: result.runB.summary.successRate * 100 },
          { metric: "속도(적은 단계)", A: lowerBetterScore(stepsA, stepsB, stepsA), B: lowerBetterScore(stepsA, stepsB, stepsB) },
          { metric: "평균 보상", A: higherBetterScore(rewardA, rewardB, rewardA), B: higherBetterScore(rewardA, rewardB, rewardB) },
          { metric: "안정성(낮은 분산)", A: lowerBetterScore(stdA, stdB, stdA), B: lowerBetterScore(stdA, stdB, stdB) },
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
    <Layout crumbs={["개요", "실행 비교"]}>
      <h1 className="page-title">실행 비교</h1>
      <p className="page-subtitle">두 개의 실험 실행(run)을 선택하여 성능 지표, 실패 유형, 실험 조건을 종합적으로 비교합니다.</p>

      <div className="mb-4 flex items-center gap-3.5 max-[1100px]:flex-wrap">
        <div className="flex flex-1 items-center gap-2.5 rounded-[9px] border border-border bg-elevated px-3.5 py-2.5">
          <span className="whitespace-nowrap rounded-[5px] bg-accent/10 px-2 py-[3px] text-[11px] font-bold text-accent-strong">실행 A</span>
          <select className="flex-1 border-none bg-transparent text-sm text-text outline-none" value={runAId} onChange={(e) => setRunAId(e.target.value)}>
            {runs.map((r) => (
              <option key={r.id} value={r.id}>{r.name} ({r.method})</option>
            ))}
          </select>
        </div>
        <ArrowLeftRight size={18} color="var(--color-muted)" />
        <div className="flex flex-1 items-center gap-2.5 rounded-[9px] border border-border bg-elevated px-3.5 py-2.5">
          <span className="whitespace-nowrap rounded-[5px] bg-blue-500/15 px-2 py-[3px] text-[11px] font-bold text-info">실행 B</span>
          <select className="flex-1 border-none bg-transparent text-sm text-text outline-none" value={runBId} onChange={(e) => setRunBId(e.target.value)}>
            {runs.map((r) => (
              <option key={r.id} value={r.id}>{r.name} ({r.method})</option>
            ))}
          </select>
        </div>
        <button className="btn-primary" onClick={handleCompare} disabled={loading}>
          <Play size={14} /> {loading ? "비교 중..." : "비교하기"}
        </button>
      </div>

      {error && <div className="empty-note mb-4"><Info size={14} />{error}</div>}

      {result && !result.comparable && showWarning && (
        <div className="mb-[18px] flex items-center gap-2.5 rounded-[9px] border border-warning/35 bg-warning/10 px-4 py-3 text-[13.5px] text-warning">
          <AlertTriangle size={16} />
          <span className="flex-1">
            평가 조건 불일치: {result.mismatches.map((m) => FIELD_LABEL[m.field] || m.field).join(", ")} 항목이 다릅니다. 직접 비교 시 주의하세요.
          </span>
          <button className="flex cursor-pointer border-none bg-transparent text-warning" onClick={() => setShowWarning(false)}><X size={15} /></button>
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
                <span className="card-title">주요 지표 비교</span>
                <span className="card-sub">두 실행의 핵심 성능 지표를 나란히 비교합니다.</span>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>지표</th>
                    <th><span className="mr-1 inline-block h-2 w-2 rounded-full bg-accent-strong" /> {result.runA.name}</th>
                    <th><span className="mr-1 inline-block h-2 w-2 rounded-full bg-info" /> {result.runB.name}</th>
                    <th>차이 (A - B)</th>
                  </tr>
                </thead>
                <tbody>
                  <MetricRow label="성공률" a={`${(result.runA.summary.successRate * 100).toFixed(1)} %`} b={`${(result.runB.summary.successRate * 100).toFixed(1)} %`} diff={`${((result.runA.summary.successRate - result.runB.summary.successRate) * 100).toFixed(1)} pp`} />
                  <MetricRow label="성공 횟수" a={`${result.runA.summary.successCount} / ${result.runA.summary.totalEpisodes}`} b={`${result.runB.summary.successCount} / ${result.runB.summary.totalEpisodes}`} diff={`${result.runA.summary.successCount - result.runB.summary.successCount}`} />
                  <MetricRow label="평균 단계 수" a={result.runA.summary.avgSteps?.toFixed(1) ?? "—"} b={result.runB.summary.avgSteps?.toFixed(1) ?? "—"} diff={result.runA.summary.avgSteps != null && result.runB.summary.avgSteps != null ? (result.runA.summary.avgSteps - result.runB.summary.avgSteps).toFixed(1) : "—"} />
                  <MetricRow label="평균 보상" a={result.runA.summary.avgReward?.toFixed(2) ?? "—"} b={result.runB.summary.avgReward?.toFixed(2) ?? "—"} diff={result.runA.summary.avgReward != null && result.runB.summary.avgReward != null ? (result.runA.summary.avgReward - result.runB.summary.avgReward).toFixed(2) : "—"} />
                </tbody>
              </table>

              <div className={`mt-3 rounded-[9px] border px-3.5 py-2.5 text-[12.5px] ${ciOverlap ? "border-warning/35 bg-warning/10 text-warning" : "border-success/35 bg-success/10 text-success"}`}>
                <div className="font-bold">95% 신뢰구간 (성공률)</div>
                <div className="mt-1">{result.runA.name}: {(ciA.lower * 100).toFixed(1)}% ~ {(ciA.upper * 100).toFixed(1)}%</div>
                <div>{result.runB.name}: {(ciB.lower * 100).toFixed(1)}% ~ {(ciB.upper * 100).toFixed(1)}%</div>
                <div className="mt-1">
                  {ciOverlap
                    ? "구간이 겹쳐 있어 성공률 차이가 표본 수 대비 우연일 가능성이 있습니다."
                    : "구간이 겹치지 않아 성공률 차이가 통계적으로 유의미할 가능성이 높습니다."}
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div className="card-title-group">
                  <PieIcon size={15} />
                  <span className="card-title">실패 유형 비교</span>
                </div>
              </div>
              <p className="card-sub mb-2">두 실행의 실패 유형(횟수) 분포를 비교합니다.</p>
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
                <span className="card-title">효율성 지표 비교</span>
              </div>
              <p className="card-sub mb-2">성공률 외에 속도·보상·안정성을 함께 비교합니다. 두 실행 중 더 나은 쪽이 축마다 100에 가깝게 정규화됩니다.</p>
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
                <span className="card-title">실패 위치 분포</span>
              </div>
              <p className="card-sub mb-2">회차 시작 위치(x, z)를 평면에 표시합니다. 초록은 성공, 그 외 색은 실패 유형입니다.</p>
              <div className="grid grid-cols-2 gap-2.5">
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
                  <span className="card-title">대표 실행 영상 비교</span>
                </div>
              </div>
              <p className="card-sub mb-3">각 실행에서 실패한 회차 중 영상이 연결된 대표 사례입니다.</p>
              <div className="grid grid-cols-2 gap-3.5 max-[1100px]:grid-cols-1">
                <VideoCard label={result.runA.name} videoId={result.runA.representativeVideoId} />
                <VideoCard label={result.runB.name} videoId={result.runB.representativeVideoId} />
              </div>
            </div>

            <div className="card">
              <div className="card-title-group mb-3">
                <CheckCircle2 size={15} />
                <span className="card-title">조건 일치 여부</span>
                <span className={`ml-auto rounded-[5px] px-2 py-[3px] text-[11.5px] font-bold ${scoreTone}`}>
                  공정성 스코어 {conditionScore}점
                </span>
              </div>
              <p className="card-sub mb-2.5">두 실행의 평가 조건이 일치하는지 항목별로 확인합니다.</p>
              <table>
                <thead>
                  <tr>
                    <th>조건 항목</th>
                    <th>{result.runA.name}</th>
                    <th>{result.runB.name}</th>
                    <th>일치 여부</th>
                  </tr>
                </thead>
                <tbody>
                  {CONDITION_FIELDS.map((field) => {
                    const match = !mismatchMap[field];
                    return (
                      <tr key={field}>
                        <td>{FIELD_LABEL[field]}</td>
                        <td>{String(result.runA[field])}</td>
                        <td>{String(result.runB[field])}</td>
                        <td>
                          <span className={`rounded-[5px] px-2 py-[3px] text-[11.5px] font-bold ${match ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>
                            {match ? "✓ 일치" : "✕ 불일치"}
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

      {matrixMethods.length > 0 && (
        <div className="card mt-[18px]">
          <div className="card-title-group mb-1">
            <Layers size={15} />
            <span className="card-title">일반화 성능 매트릭스</span>
          </div>
          <p className="card-sub mb-2.5">평가 조건별로 방법(PPO/FIXED 등)의 성공률을 한눈에 비교합니다. 전체 실험을 대상으로 합니다.</p>
          <table>
            <thead>
              <tr>
                <th>평가 조건</th>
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
      <h2 id="episode-outcomes-title" className="card-title mb-2">회차 결과 변화</h2>
      {!canPair ? (
        <p className="empty-note">평가 조건과 평가 세트가 일치하는 실행에서 회차를 비교할 수 있습니다.</p>
      ) : !episodeLists ? (
        <p role="status" className="empty-note">회차를 불러오는 중입니다.</p>
      ) : episodeLists.error ? (
        <p role="alert" className="empty-note">{episodeLists.error}</p>
      ) : (
        <>
          <p className="card-sub mb-2">같은 평가 세트의 동일 회차 번호를 짝짓습니다.</p>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[13px]">
            <span>짝지은 회차 {pairs.length}개 · 결과 변경 {changed.length}개 · 짝 없는 회차 {unmatched}개</span>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={onlyChanged} onChange={(event) => setOnlyChanged(event.target.checked)} />
              결과가 바뀐 회차만 보기
            </label>
          </div>
          {rows.length === 0 ? (
            <p className="empty-note">{pairs.length ? "성공 여부가 바뀐 회차가 없습니다." : "양쪽에 공통으로 등록된 회차가 없습니다."}</p>
          ) : (
            <div className="max-h-[320px] overflow-auto">
              <table>
                <thead><tr><th>회차</th><th>{result.runA.name}</th><th>{result.runB.name}</th><th>영상</th></tr></thead>
                <tbody>
                  {rows.map(({ a, b }) => (
                    <tr key={a.episodeNo}>
                      <th scope="row">#{a.episodeNo}</th>
                      <td className={a.success ? "text-success" : "text-danger"}>{a.success ? "성공" : "실패"}</td>
                      <td className={b.success ? "text-success" : "text-danger"}>{b.success ? "성공" : "실패"}</td>
                      <td>{a.videoUrl || b.videoUrl ? (
                        <Link
                          className="font-semibold text-accent-strong hover:underline"
                          to={{ pathname: "/replay", search: `?${new URLSearchParams({ runA: result.runA.id, runB: result.runB.id, episode: a.episodeNo })}` }}
                          aria-label={`${a.episodeNo}번 회차 비교 영상 보기`}
                        >비교 영상 보기</Link>
                      ) : <span className="text-muted">연결된 영상 없음</span>}</td>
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
  return (
    <div className="rounded-[9px] border border-border bg-elevated-2 p-3">
      <div className="mb-2 text-[12.5px] font-semibold">{label}</div>
      {videoId ? (
        <video className="aspect-[16/10] w-full rounded-[7px] bg-black" controls src={attachmentFileUrl(videoId)} />
      ) : (
        <div className="flex aspect-[16/10] items-center justify-center rounded-[7px] bg-black text-faint">대표 영상 없음</div>
      )}
    </div>
  );
}
