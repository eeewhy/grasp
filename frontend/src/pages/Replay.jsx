import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Layers, Play, Info, AlertTriangle } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, ResponsiveContainer } from "recharts";
import Layout from "../components/Layout";
import { listRuns } from "../api/runs";
import { listEpisodes } from "../api/episodes";
import { ApiError } from "../api/client";
import { useI18n } from "../i18n";

// 실패 유형별 색상. 표시 문구는 i18n 사전(fail.*)에서 가져온다.
const FAIL_TONE = {
  COLLISION: "bg-danger/10 text-danger",
  DROP: "bg-blue-500/15 text-info",
  TIMEOUT: "bg-slate-500/20 text-muted",
};

// 비교 영상 편집기 주소. 사이드바 링크와 같은 환경변수를 쓴다(기본값 동일).
const VIDEO_EDITOR_ORIGIN = new URL(
  import.meta.env.VITE_VIDEO_EDITOR_URL?.trim() || "http://127.0.0.1:18124/"
).origin;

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
  const { t } = useI18n();

  const [compareMode, setCompareMode] = useState(false);
  const [runIdB, setRunIdB] = useState("");
  const [episodesB, setEpisodesB] = useState([]);
  const [episodesErrorB, setEpisodesErrorB] = useState("");
  const [editorError, setEditorError] = useState("");
  const [selectedNoB, setSelectedNoB] = useState(null);
  const videoARef = useRef(null);
  const videoBRef = useRef(null);

  const failLabel = (code) => (FAIL_TONE[code] ? t(`fail.${code}`) : code);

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
          setEpisodesError(t("replay.linkRunsError"));
          return;
        }
        setRunId(initialPair.runA);
        setRunIdB(initialPair.runB);
        setCompareMode(true);
      })
      .catch(() => {
        if (active) setEpisodesError(t("runs.loadError"));
      });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
          setEpisodesError(exists ? "" : t("replay.linkEpisodeError"));
          return;
        }
        setEpisodesError("");
        setSelectedNo(res.items.find((e) => !e.success)?.episodeNo ?? res.items[0]?.episodeNo ?? null);
      })
      .catch((err) => {
        if (!active) return;
        setEpisodes([]);
        setSelectedNo(null);
        setEpisodesError(err instanceof ApiError ? err.message : t("replay.episodesError"));
      });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
          setEpisodesErrorB(exists ? "" : t("replay.linkEpisodeErrorB"));
          return;
        }
        setEpisodesErrorB("");
        setSelectedNoB(res.items.find((e) => !e.success)?.episodeNo ?? res.items[0]?.episodeNo ?? null);
      })
      .catch(() => {
        if (!active) return;
        setEpisodesB([]);
        setSelectedNoB(null);
        setEpisodesErrorB(t("replay.episodesErrorB"));
      });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      setEditorError(t("replay.editor.externalVideo"));
      return;
    }
    const editor = window.open(`${VIDEO_EDITOR_ORIGIN}/#source=${encodeURIComponent(location.origin)}`, "_blank");
    if (!editor) {
      setEditorError(t("replay.editor.popupBlocked"));
      return;
    }
    const timeout = window.setTimeout(() => {
      window.removeEventListener("message", sendVideos);
      setEditorError(t("replay.editor.noResponse"));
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
          const episodeNo = index ? selectedB.episodeNo : selected.episodeNo;
          return new File([video], `episode-${episodeNo}-${index ? "B" : "A"}.mp4`, { type: "video/mp4" });
        }));
        editor.postMessage({ type: "grasplab-video-editor:files", files }, VIDEO_EDITOR_ORIGIN);
      } catch {
        editor.postMessage({ type: "grasplab-video-editor:error" }, VIDEO_EDITOR_ORIGIN);
      }
    }
    window.addEventListener("message", sendVideos);
  }

  return (
    <Layout crumbs={[t("nav.runs"), t("nav.replay")]}>
      <h1 className="page-title">{t("replay.title")}</h1>
      <p className="page-subtitle">{t("replay.subtitle")}</p>

      <div className="mb-4 flex items-center gap-2.5">
        <span className="text-[13px] text-muted">{t("replay.pickRun")}</span>
        <select
          className="flex-1 max-w-[320px] rounded-lg border border-border bg-elevated px-3 py-2 text-[13px] text-text"
          value={runId}
          aria-label={t("replay.pickRun")}
          onChange={(e) => setRunId(e.target.value)}
        >
          {runs.map((r) => (
            <option key={r.id} value={r.id}>{r.name} ({r.method})</option>
          ))}
        </select>
      </div>

      <label className="mb-4 flex w-fit items-center gap-2 rounded-lg border border-border bg-elevated px-3 py-2 text-[13px] text-muted">
        <input type="checkbox" checked={compareMode} onChange={(e) => setCompareMode(e.target.checked)} />
        <span>{t("replay.compareToggle")}</span>
      </label>

      <div className="grid grid-cols-[300px_1fr] items-start gap-[18px] max-[1200px]:grid-cols-1">
        <div className="card sticky top-[18px]">
          <div className="card-title-group mb-1.5">
            <Layers size={15} />
            <span className="card-title">{t("replay.listTitle")}</span>
          </div>
          <p className="card-sub">{t("replay.listSub")}</p>

          <label className="mt-3 mb-2 flex items-center gap-2 rounded-lg border border-border bg-elevated-2 px-3 py-[9px] text-[13px]">
            <span className="flex-1">{t("replay.onlyFailed")}</span>
            <input type="checkbox" checked={onlyFailed} onChange={(e) => setOnlyFailed(e.target.checked)} />
          </label>
          <div className="mb-2.5 text-[11.5px] text-muted">{t("replay.shown", { total: episodes.length, shown: list.length })}</div>

          {episodesError ? (
            <div className="empty-note"><AlertTriangle size={14} />{episodesError}</div>
          ) : list.length === 0 ? (
            <div className="empty-note"><Info size={14} />{t("replay.noEpisodes")}</div>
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
                        {tone && <span className={`rounded-[5px] px-1.5 py-0.5 text-[10.5px] font-bold ${tone}`}>{failLabel(ep.failureType)}</span>}
                      </div>
                      <div className="mt-0.5 text-[11px] text-muted">{t("replay.rewardSteps", { reward: ep.rewardSum.toFixed(2), steps: ep.steps })}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div>
          {!selected ? (
            <div className="card empty-note"><Info size={14} />{t("replay.pickEpisode")}</div>
          ) : (
            <>
              <div className="card">
                <div className="card-header">
                  <div className="card-title-group">
                    <Play size={15} />
                    <span className="card-title">{t("replay.episodeTitle", { no: String(selected.episodeNo).padStart(3, "0") })}</span>
                    {selected.failureType && (
                      <span className={`rounded-[5px] px-1.5 py-0.5 text-[10.5px] font-bold ${FAIL_TONE[selected.failureType]}`}>
                        {failLabel(selected.failureType)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-[1fr_260px] gap-4 max-[900px]:grid-cols-1">
                  {selected.videoUrl ? (
                    <video ref={videoARef} className="aspect-[16/10] w-full rounded-[9px] bg-black" controls src={selected.videoUrl} onTimeUpdate={compareMode ? handleTimeUpdateA : undefined} />
                  ) : (
                    <div className="flex aspect-[16/10] items-center justify-center rounded-[9px] bg-black text-faint">
                      {t("replay.noVideo")}
                    </div>
                  )}

                  <div className="rounded-card border border-border bg-elevated p-4 shadow-card">
                    <div className="card-title-group mb-3">
                      <Info size={14} />
                      <span className="card-title">{t("replay.episodeInfo")}</span>
                    </div>
                    <dl className="flex flex-col gap-3">
                      <div className="flex justify-between gap-2 text-[12.5px]">
                        <dt className="text-muted">{t("detail.col.success")}</dt>
                        <dd className="m-0 text-right font-semibold">
                          {selected.success ? (
                            <span className="rounded-[5px] bg-success/10 px-2 py-[3px] text-[11.5px] font-bold text-success">{t("detail.success")}</span>
                          ) : (
                            <span className="rounded-[5px] bg-danger/10 px-2 py-[3px] text-[11.5px] font-bold text-danger">{t("detail.failure")}</span>
                          )}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2 text-[12.5px]"><dt className="text-muted">{t("detail.col.failureType")}</dt><dd className="m-0 text-right font-semibold">{selected.failureType ? failLabel(selected.failureType) : "—"}</dd></div>
                      <div className="flex justify-between gap-2 text-[12.5px]"><dt className="text-muted">{t("detail.col.reward")}</dt><dd className="m-0 text-right font-semibold">{selected.rewardSum.toFixed(2)}</dd></div>
                      <div className="flex justify-between gap-2 text-[12.5px]"><dt className="text-muted">{t("replay.steps")}</dt><dd className="m-0 text-right font-semibold">{selected.steps}</dd></div>
                      <div className="flex justify-between gap-2 text-[12.5px]"><dt className="text-muted">{t("replay.startPos")}</dt><dd className="m-0 text-right font-mono text-[11.5px]">{selected.startPos}</dd></div>
                    </dl>
                  </div>
                </div>
              </div>

              {compareMode && (
                <div className="card mt-4">
                  <div className="card-title-group mb-3">
                    <Play size={15} />
                    <span className="card-title">{t("replay.compareTitle")}</span>
                  </div>
                  <div className="mb-3 flex flex-wrap items-center gap-2.5">
                    <span className="text-[13px] text-muted">{t("replay.compareRun")}</span>
                    <select
                      className="max-w-[320px] flex-1 rounded-lg border border-border bg-elevated px-3 py-2 text-[13px] text-text"
                      value={runIdB}
                      aria-label={t("replay.compareRun")}
                      onChange={(e) => setRunIdB(e.target.value)}
                    >
                      {runs.map((r) => (
                        <option key={r.id} value={r.id}>{r.name} ({r.method})</option>
                      ))}
                    </select>
                    {episodesB.length > 0 && (
                      <div className="flex items-center gap-2 text-[12.5px]">
                        <button className="icon-btn" title={t("replay.prevEpisode")} aria-label={t("replay.prevEpisode")} onClick={() => shiftEpisodeB(-1)}>◀</button>
                        <span>#{String(selectedNoB ?? 0).padStart(3, "0")}</span>
                        <button className="icon-btn" title={t("replay.nextEpisode")} aria-label={t("replay.nextEpisode")} onClick={() => shiftEpisodeB(1)}>▶</button>
                      </div>
                    )}
                  </div>

                  {episodesErrorB ? (
                    <p role="alert" className="empty-note">{episodesErrorB}</p>
                  ) : selectedB?.videoUrl ? (
                    <video ref={videoBRef} className="aspect-[16/10] w-full rounded-[9px] bg-black" controls src={selectedB.videoUrl} />
                  ) : (
                    <div className="flex aspect-[16/10] items-center justify-center rounded-[9px] bg-black text-faint">
                      {t("replay.noVideo")}
                    </div>
                  )}

                  <div className="mt-3 flex gap-2">
                    <button className="btn-primary" onClick={playBoth}><Play size={14} /> {t("replay.playBoth")}</button>
                    <button className="icon-btn" onClick={pauseBoth}>{t("replay.pause")}</button>
                    {selected.videoUrl && selectedB?.videoUrl && ["localhost", "127.0.0.1"].includes(location.hostname) && (
                      <button className="icon-btn" onClick={openVideoEditor}>{t("replay.editVideo")}</button>
                    )}
                  </div>
                  {editorError && <p role="alert" className="empty-note mt-2">{editorError}</p>}
                </div>
              )}

              <div className="card mt-4">
                <span className="card-title">{t("replay.rewardTrend")}</span>
                <p className="card-sub mb-1.5">{t("replay.rewardTrendSub")}</p>
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={rewardSeries} margin={{ top: 20, right: 20, left: -10, bottom: 0 }}>
                    <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
                    <XAxis dataKey="episodeNo" tick={{ fill: "var(--color-muted)", fontSize: 11 }} />
                    <YAxis tick={{ fill: "var(--color-muted)", fontSize: 11 }} />
                    <Tooltip contentStyle={{ background: "var(--color-elevated-2)", border: "1px solid var(--color-border)", borderRadius: 8, fontSize: 12 }} />
                    <ReferenceLine x={selected.episodeNo} stroke="var(--color-accent-strong)" strokeDasharray="4 3" label={{ value: `#${selected.episodeNo}`, position: "top", fill: "var(--color-accent-strong)", fontSize: 11 }} />
                    <Line type="monotone" dataKey="reward" stroke="var(--color-accent-strong)" dot={false} strokeWidth={2} name={t("detail.col.reward")} />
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
