import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Layers, Play, Info, AlertTriangle } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, ResponsiveContainer } from "recharts";
import Layout from "../components/Layout";
import { listRuns } from "../api/runs";
import { listEpisodes } from "../api/episodes";
import { ApiError } from "../api/client";

const FAIL_TONE = {
  COLLISION: { label: "충돌 (Collision)", tone: "bg-danger/10 text-danger" },
  DROP: { label: "낙하 (Drop)", tone: "bg-blue-500/15 text-info" },
  TIMEOUT: { label: "시간 초과 (Timeout)", tone: "bg-slate-500/20 text-muted" },
};

const VIDEO_EDITOR_ORIGIN = "http://127.0.0.1:18124";

// Tailwind: className은 전부 Tailwind 유틸리티. "card", "icon-btn", "empty-note" 같은 단어형 클래스는
// 순수 CSS가 아니라 src/index.css의 @layer components에서 @apply로 정의한 Tailwind 조합임.
export default function Replay() {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const runA = params.get("runA");
  const runB = params.get("runB");
  const episode = Number(params.get("episode"));
  const initialPair = /^[1-9]\d*$/.test(runA ?? "") && /^[1-9]\d*$/.test(runB ?? "")
    && runA !== runB && Number.isSafeInteger(episode) && episode > 0 ? { runA, runB, episode } : null;
  return <ReplayView key={search} initialPair={initialPair} />;
}

function ReplayView({ initialPair }) {
  const [runs, setRuns] = useState([]);
  const [runId, setRunId] = useState("");
  const [episodes, setEpisodes] = useState([]);
  const [episodesError, setEpisodesError] = useState("");
  const [onlyFailed, setOnlyFailed] = useState(!initialPair);
  const [selectedNo, setSelectedNo] = useState(null);

  const [compareMode, setCompareMode] = useState(false);
  const [runIdB, setRunIdB] = useState("");
  const [episodesB, setEpisodesB] = useState([]);
  const [episodesErrorB, setEpisodesErrorB] = useState("");
  const [editorError, setEditorError] = useState("");
  const [selectedNoB, setSelectedNoB] = useState(null);
  const videoARef = useRef(null);
  const videoBRef = useRef(null);

  useEffect(() => {
    let active = true;
    listRuns({ archived: false })
      .then((data) => {
        if (!active) return;
        setRuns(data);
        if (!initialPair) {
          if (data.length > 0) setRunId(String(data[0].id));
          return;
        }
        const ids = new Set(data.map((run) => String(run.id)));
        if (!ids.has(initialPair.runA) || !ids.has(initialPair.runB)) {
          setEpisodesError("링크의 비교 실행을 열 수 없습니다. 목록에서 실험을 다시 선택해 주세요.");
          return;
        }
        setRunId(initialPair.runA);
        setRunIdB(initialPair.runB);
        setCompareMode(true);
      })
      .catch(() => {
        if (active) setEpisodesError("실험 목록을 불러오지 못했습니다.");
      });
    return () => { active = false; };
  }, [initialPair]);

  useEffect(() => {
    if (!runId) return;
    let active = true;
    listEpisodes(runId)
      .then((res) => {
        if (!active) return;
        setEpisodes(res.items);
        const requested = runId === initialPair?.runA ? initialPair.episode : null;
        if (requested !== null) {
          const exists = res.items.some((episode) => episode.episodeNo === requested);
          setSelectedNo(exists ? requested : null);
          setEpisodesError(exists ? "" : "이 실행에서 링크의 회차를 찾을 수 없습니다.");
          return;
        }
        setEpisodesError("");
        setSelectedNo(res.items.find((e) => !e.success)?.episodeNo ?? res.items[0]?.episodeNo ?? null);
      })
      .catch((err) => {
        if (!active) return;
        setEpisodes([]);
        setSelectedNo(null);
        setEpisodesError(err instanceof ApiError ? err.message : "회차 목록을 불러오지 못했습니다. 잠시 후 다시 시도하세요.");
      });
    return () => { active = false; };
  }, [runId, initialPair]);

  useEffect(() => {
    if (compareMode && !runIdB && runs.length > 0) {
      const other = runs.find((r) => String(r.id) !== runId);
      setRunIdB(String(other ? other.id : runs[0].id));
    }
  }, [compareMode, runs, runId, runIdB]);

  useEffect(() => {
    if (!compareMode || !runIdB) return;
    let active = true;
    listEpisodes(runIdB)
      .then((res) => {
        if (!active) return;
        setEpisodesB(res.items);
        const requested = runIdB === initialPair?.runB ? initialPair.episode : null;
        if (requested !== null) {
          const exists = res.items.some((episode) => episode.episodeNo === requested);
          setSelectedNoB(exists ? requested : null);
          setEpisodesErrorB(exists ? "" : "비교 실행에서 링크의 회차를 찾을 수 없습니다.");
          return;
        }
        setEpisodesErrorB("");
        setSelectedNoB(res.items.find((e) => !e.success)?.episodeNo ?? res.items[0]?.episodeNo ?? null);
      })
      .catch(() => {
        if (!active) return;
        setEpisodesB([]);
        setSelectedNoB(null);
        setEpisodesErrorB("비교 실행의 회차를 불러오지 못했습니다.");
      });
    return () => { active = false; };
  }, [compareMode, runIdB, initialPair]);

  const list = onlyFailed ? episodes.filter((e) => !e.success) : episodes;
  const selected = episodes.find((e) => e.episodeNo === selectedNo);
  const selectedB = episodesB.find((e) => e.episodeNo === selectedNoB);
  const rewardSeries = useMemo(() => episodes.map((e) => ({ episodeNo: e.episodeNo, reward: e.rewardSum })), [episodes]);

  function shiftEpisodeB(delta) {
    if (episodesB.length === 0) return;
    const idx = episodesB.findIndex((e) => e.episodeNo === selectedNoB);
    const nextIdx = Math.min(Math.max(idx + delta, 0), episodesB.length - 1);
    setSelectedNoB(episodesB[nextIdx].episodeNo);
  }

  function handleTimeUpdateA() {
    const a = videoARef.current;
    const b = videoBRef.current;
    if (!a || !b) return;
    if (Math.abs(a.currentTime - b.currentTime) > 0.3) {
      b.currentTime = a.currentTime;
    }
  }

  function playBoth() {
    videoARef.current?.play();
    videoBRef.current?.play();
  }

  function pauseBoth() {
    videoARef.current?.pause();
    videoBRef.current?.pause();
  }

  function openVideoEditor() {
    setEditorError("");
    const videos = [selected.videoUrl, selectedB.videoUrl].map((value) => new URL(value, location.href));
    if (videos.some((url) => url.origin !== location.origin)) {
      setEditorError("직접 내려받은 MP4 파일은 편집기에서 선택할 수 있습니다.");
      return;
    }
    const editor = window.open(`${VIDEO_EDITOR_ORIGIN}/#source=${encodeURIComponent(location.origin)}`, "_blank");
    if (!editor) {
      setEditorError("팝업을 허용한 뒤 다시 시도하세요.");
      return;
    }
    const timeout = window.setTimeout(() => {
      window.removeEventListener("message", sendVideos);
      setEditorError("로컬 영상 편집기가 응답하지 않습니다. 18124 포트에서 편집기를 실행한 뒤 다시 시도하세요.");
    }, 15000);

    async function sendVideos(event) {
      if (event.origin !== VIDEO_EDITOR_ORIGIN || event.source !== editor
        || event.data?.type !== "grasplab-video-editor:ready") return;
      window.clearTimeout(timeout);
      window.removeEventListener("message", sendVideos);
      try {
        const files = await Promise.all(videos.map(async (url, index) => {
          const response = await fetch(url, { credentials: "same-origin" });
          if (!response.ok) throw new Error("Cannot load video");
          const video = await response.blob();
          return new File([video], `회차-${index ? selectedB.episodeNo : selected.episodeNo}-${index ? "B" : "A"}.mp4`, { type: "video/mp4" });
        }));
        editor.postMessage({ type: "grasplab-video-editor:files", files }, VIDEO_EDITOR_ORIGIN);
      } catch {
        editor.postMessage({ type: "grasplab-video-editor:error" }, VIDEO_EDITOR_ORIGIN);
      }
    }
    window.addEventListener("message", sendVideos);
  }

  return (
    <Layout crumbs={["실험 목록", "회차 리플레이"]}>
      <h1 className="page-title">회차 리플레이</h1>
      <p className="page-subtitle">선택한 실험 회차의 비디오와 보상 추이를 확인합니다.</p>

      <div className="mb-4 flex items-center gap-2.5">
        <span className="text-[13px] text-muted">실험 선택</span>
        <select className="flex-1 max-w-[320px] rounded-lg border border-border bg-elevated px-3 py-2 text-[13px] text-text" value={runId} onChange={(e) => setRunId(e.target.value)}>
          {runs.map((r) => (
            <option key={r.id} value={r.id}>{r.name} ({r.method})</option>
          ))}
        </select>
      </div>

      <label className="mb-4 flex w-fit items-center gap-2 rounded-lg border border-border bg-elevated px-3 py-2 text-[13px] text-muted">
        <input type="checkbox" checked={compareMode} onChange={(e) => setCompareMode(e.target.checked)} />
        <span>비교 리플레이 (다른 실행과 동시 재생)</span>
      </label>

      <div className="grid grid-cols-[300px_1fr] items-start gap-[18px] max-[1200px]:grid-cols-1">
        <div className="card sticky top-[18px]">
          <div className="card-title-group mb-1.5">
            <Layers size={15} />
            <span className="card-title">회차 목록</span>
          </div>
          <p className="card-sub">실험의 에피소드(회차) 목록입니다.</p>

          <label className="mt-3 mb-2 flex items-center gap-2 rounded-lg border border-border bg-elevated-2 px-3 py-[9px] text-[13px]">
            <span className="flex-1">실패 회차만 보기</span>
            <input type="checkbox" checked={onlyFailed} onChange={(e) => setOnlyFailed(e.target.checked)} />
          </label>
          <div className="mb-2.5 text-[11.5px] text-muted">총 {episodes.length}회차 중 {list.length}개 표시</div>

          {episodesError ? (
            <div className="empty-note"><AlertTriangle size={14} />{episodesError}</div>
          ) : list.length === 0 ? (
            <div className="empty-note"><Info size={14} />표시할 회차가 없습니다.</div>
          ) : (
            <div className="flex max-h-[560px] flex-col gap-2 overflow-y-auto">
              {list.map((ep) => {
                const tone = ep.failureType ? FAIL_TONE[ep.failureType] : null;
                const isSelected = ep.episodeNo === selectedNo;
                return (
                  <div
                    key={ep.episodeNo}
                    className={
                      "flex cursor-pointer items-center gap-2.5 rounded-lg border p-2 " +
                      (isSelected ? "border-accent bg-accent/10" : "border-transparent hover:bg-elevated-2")
                    }
                    onClick={() => setSelectedNo(ep.episodeNo)}
                  >
                    <div className="relative flex h-10 w-[54px] flex-shrink-0 items-center justify-center rounded-md bg-black text-faint">
                      <Play size={16} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[12.5px] font-bold">
                        <span>#{String(ep.episodeNo).padStart(3, "0")}</span>
                        {tone && <span className={`rounded-[5px] px-1.5 py-0.5 text-[10.5px] font-bold ${tone.tone}`}>{tone.label}</span>}
                      </div>
                      <div className="mt-0.5 text-[11px] text-muted">보상: {ep.rewardSum.toFixed(2)} · 단계 수: {ep.steps}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div>
          {!selected ? (
            <div className="card empty-note"><Info size={14} />회차를 선택하세요.</div>
          ) : (
            <>
              <div className="card">
                <div className="card-header">
                  <div className="card-title-group">
                    <Play size={15} />
                    <span className="card-title">회차 #{String(selected.episodeNo).padStart(3, "0")}</span>
                    {selected.failureType && (
                      <span className={`rounded-[5px] px-1.5 py-0.5 text-[10.5px] font-bold ${FAIL_TONE[selected.failureType].tone}`}>
                        {FAIL_TONE[selected.failureType].label}
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-[1fr_260px] gap-4">
                  {selected.videoUrl ? (
                    <video ref={videoARef} className="aspect-[16/10] w-full rounded-[9px] bg-black" controls src={selected.videoUrl} onTimeUpdate={compareMode ? handleTimeUpdateA : undefined} />
                  ) : (
                    <div className="flex aspect-[16/10] items-center justify-center rounded-[9px] bg-black text-faint">
                      연결된 영상이 없습니다
                    </div>
                  )}

                  <div className="rounded-card border border-border bg-elevated p-4 shadow-card">
                    <div className="card-title-group mb-3">
                      <Info size={14} />
                      <span className="card-title">회차 정보</span>
                    </div>
                    <dl className="flex flex-col gap-3">
                      <div className="flex justify-between gap-2 text-[12.5px]">
                        <dt className="text-muted">성공 여부</dt>
                        <dd className="m-0 text-right font-semibold">
                          {selected.success ? (
                            <span className="rounded-[5px] bg-success/10 px-2 py-[3px] text-[11.5px] font-bold text-success">✓ 성공</span>
                          ) : (
                            <span className="rounded-[5px] bg-danger/10 px-2 py-[3px] text-[11.5px] font-bold text-danger">✕ 실패</span>
                          )}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2 text-[12.5px]"><dt className="text-muted">실패 유형</dt><dd className="m-0 text-right font-semibold">{selected.failureType ? FAIL_TONE[selected.failureType].label : "—"}</dd></div>
                      <div className="flex justify-between gap-2 text-[12.5px]"><dt className="text-muted">보상 합계</dt><dd className="m-0 text-right font-semibold">{selected.rewardSum.toFixed(2)}</dd></div>
                      <div className="flex justify-between gap-2 text-[12.5px]"><dt className="text-muted">단계 수 (Step)</dt><dd className="m-0 text-right font-semibold">{selected.steps}</dd></div>
                      <div className="flex justify-between gap-2 text-[12.5px]"><dt className="text-muted">시작 위치</dt><dd className="m-0 text-right font-mono text-[11.5px]">{selected.startPos}</dd></div>
                    </dl>
                  </div>
                </div>
              </div>

              {compareMode && (
                <div className="card mt-4">
                  <div className="card-title-group mb-3">
                    <Play size={15} />
                    <span className="card-title">비교 리플레이</span>
                  </div>
                  <div className="mb-3 flex flex-wrap items-center gap-2.5">
                    <span className="text-[13px] text-muted">비교 실행</span>
                    <select
                      className="max-w-[320px] flex-1 rounded-lg border border-border bg-elevated px-3 py-2 text-[13px] text-text"
                      value={runIdB}
                      onChange={(e) => setRunIdB(e.target.value)}
                    >
                      {runs.map((r) => (
                        <option key={r.id} value={r.id}>{r.name} ({r.method})</option>
                      ))}
                    </select>
                    {episodesB.length > 0 && (
                      <div className="flex items-center gap-2 text-[12.5px]">
                        <button className="icon-btn" onClick={() => shiftEpisodeB(-1)}>◀</button>
                        <span>#{String(selectedNoB ?? 0).padStart(3, "0")}</span>
                        <button className="icon-btn" onClick={() => shiftEpisodeB(1)}>▶</button>
                      </div>
                    )}
                  </div>

                  {episodesErrorB ? (
                    <p role="alert" className="empty-note">{episodesErrorB}</p>
                  ) : selectedB?.videoUrl ? (
                    <video ref={videoBRef} className="aspect-[16/10] w-full rounded-[9px] bg-black" controls src={selectedB.videoUrl} />
                  ) : (
                    <div className="flex aspect-[16/10] items-center justify-center rounded-[9px] bg-black text-faint">
                      연결된 영상이 없습니다
                    </div>
                  )}

                  <div className="mt-3 flex gap-2">
                    <button className="btn-primary" onClick={playBoth}><Play size={14} /> 함께 재생</button>
                    <button className="icon-btn" onClick={pauseBoth}>일시정지</button>
                    {selected.videoUrl && selectedB?.videoUrl && ["localhost", "127.0.0.1"].includes(location.hostname) && (
                      <button className="icon-btn" onClick={openVideoEditor}>비교 영상 편집</button>
                    )}
                  </div>
                  {editorError && <p role="alert" className="empty-note mt-2">{editorError}</p>}
                </div>
              )}

              <div className="card mt-4">
                <span className="card-title">회차별 보상 추이</span>
                <p className="card-sub mb-1.5">현재 실험의 전체 회차 중, 선택한 회차의 위치를 표시합니다.</p>
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={rewardSeries} margin={{ top: 20, right: 20, left: -10, bottom: 0 }}>
                    <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
                    <XAxis dataKey="episodeNo" tick={{ fill: "var(--color-muted)", fontSize: 11 }} />
                    <YAxis tick={{ fill: "var(--color-muted)", fontSize: 11 }} />
                    <Tooltip contentStyle={{ background: "var(--color-elevated-2)", border: "1px solid var(--color-border)", borderRadius: 8, fontSize: 12 }} />
                    <ReferenceLine x={selected.episodeNo} stroke="var(--color-accent-strong)" strokeDasharray="4 3" label={{ value: `#${selected.episodeNo}`, position: "top", fill: "var(--color-accent-strong)", fontSize: 11 }} />
                    <Line type="monotone" dataKey="reward" stroke="var(--color-accent-strong)" dot={false} strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </div>
      </div>
    </Layout>
  );
}
