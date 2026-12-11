import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Info,
  FlaskConical,
  BarChart3,
  Layers,
  Paperclip,
  Archive,
  Edit3,
  Play,
  Download,
  ExternalLink,
  Link2,
  Trash2,
  Plus,
  X,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import Layout from "../components/Layout";
import Badge from "../components/Badge";
import { getRun, getRunSummary, archiveRun, updateRun } from "../api/runs";
import {
  listEpisodes,
  listAttachments,
  attachmentFileUrl,
  linkVideo,
  uploadAttachment,
  deleteAttachment,
  episodesCsvUrl,
} from "../api/episodes";
import { ApiError } from "../api/client";
import { useI18n } from "../i18n";
import { parseConfig, formatConfigValue } from "../utils/config";

const TABS = [
  { key: "overview", labelKey: "detail.tab.overview", icon: Info },
  { key: "episodes", labelKey: "detail.tab.episodes", icon: Layers },
  { key: "attachments", labelKey: "detail.tab.attachments", icon: Paperclip },
];

const EPISODE_PAGE_SIZE = 25;

const FAIL_COLORS = ["var(--color-accent)", "var(--color-info)", "var(--color-muted-blue)"];
// 실패 유형 이름도 번역한다 (키: fail.COLLISION 등). 모르는 값이면 코드 값을 그대로 보여준다.
const FAIL_TYPES = ["COLLISION", "DROP", "TIMEOUT"];

// Tailwind: className은 전부 Tailwind 유틸리티. "card", "btn-ghost", "page-title" 같은 단어형 클래스는
// 순수 CSS가 아니라 src/index.css의 @layer components에서 @apply로 정의한 Tailwind 조합임.
export default function RunDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState("overview");
  const { t, lang } = useI18n();

  const [run, setRun] = useState(null);
  const [summary, setSummary] = useState(null);
  const [episodes, setEpisodes] = useState([]);
  const [attachments, setAttachments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [showUpload, setShowUpload] = useState(false);
  const [uploadKind, setUploadKind] = useState("LOG");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const fileRef = useRef(null);

  const [linkingNo, setLinkingNo] = useState(null);
  const [linkAttachmentId, setLinkAttachmentId] = useState("");

  // 회차 표는 서버 페이징으로 받는다. 보상 추이 차트는 전체 흐름을 봐야 해서 전체를 따로 받는다.
  const [episodePage, setEpisodePage] = useState({ items: [], total: 0, totalPages: 1 });
  const [epPage, setEpPage] = useState(0);

  const failLabel = (code) => (FAIL_TYPES.includes(code) ? t(`fail.${code}`) : code);

  async function reload() {
    const [runRes, summaryRes, episodesRes, attachmentsRes] = await Promise.all([
      getRun(id),
      getRunSummary(id),
      listEpisodes(id),
      listAttachments(id),
    ]);
    setRun(runRes);
    setSummary(summaryRes);
    setEpisodes(episodesRes.items);
    setAttachments(attachmentsRes);
  }

  useEffect(() => {
    setLoading(true);
    setError("");
    setEpPage(0);
    reload()
      .catch(() => setError(t("detail.loadError")))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // 표에 보여줄 회차 한 페이지
  useEffect(() => {
    let active = true;
    listEpisodes(id, { page: epPage, size: EPISODE_PAGE_SIZE })
      .then((res) => {
        if (!active) return;
        setEpisodePage({
          items: res.items,
          total: res.total,
          totalPages: res.totalPages ?? 1,
        });
      })
      .catch(() => {
        if (active) setActionError(t("detail.episodePageError"));
      });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, epPage, episodes.length]);

  async function handleArchive() {
    if (!window.confirm(t("runs.archiveConfirm"))) return;
    setActionError("");
    try {
      await archiveRun(id);
      navigate("/runs");
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : t("runs.archiveError"));
    }
  }

  function startEdit() {
    setEditName(run.name);
    setEditDescription(run.description || "");
    setEditing(true);
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    setSavingEdit(true);
    setActionError("");
    try {
      const updated = await updateRun(id, { name: editName, description: editDescription });
      setRun(updated);
      setEditing(false);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : t("detail.saveError"));
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleUpload(e) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setUploadError(t("models.pickFile"));
      return;
    }
    setUploading(true);
    setUploadError("");
    try {
      await uploadAttachment(id, { file, kind: uploadKind });
      setShowUpload(false);
      if (fileRef.current) fileRef.current.value = "";
      await reload();
    } catch (err) {
      setUploadError(err instanceof ApiError ? err.message : t("models.uploadError"));
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteAttachment(attachmentId) {
    if (!window.confirm(t("detail.attach.deleteConfirm"))) return;
    setActionError("");
    try {
      await deleteAttachment(attachmentId);
      await reload();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : t("detail.attach.deleteError"));
    }
  }

  async function handleLinkVideo(episodeNo) {
    if (!linkAttachmentId) return;
    setActionError("");
    try {
      await linkVideo(id, episodeNo, Number(linkAttachmentId));
      setLinkingNo(null);
      setLinkAttachmentId("");
      await reload();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : t("detail.linkError"));
    }
  }

  if (loading) return <Layout crumbs={[t("nav.runs"), id]}><div className="empty-note"><Info size={14} />{t("common.loading")}</div></Layout>;
  if (error || !run) return <Layout crumbs={[t("nav.runs"), id]}><div className="empty-note"><Info size={14} />{error || t("detail.notFound")}</div></Layout>;

  const failureEntries = summary ? Object.entries(summary.failureCounts) : [];
  const chartData = episodes.map((e) => ({ episodeNo: e.episodeNo, reward: e.rewardSum }));
  const videoAttachments = attachments.filter((a) => a.kind === "VIDEO");

  return (
    <Layout crumbs={[t("nav.runs"), run.name]}>
      <div className="flex items-start justify-between">
        <div>
          <h1 className="page-title flex items-center gap-2.5">
            {t("detail.title", { name: run.name })}
            <Badge kind={run.kind} />
            <Badge kind={run.method} />
            <Badge kind={run.source} />
          </h1>
          <p className="page-subtitle">{t("detail.subtitle")}</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={startEdit}><Edit3 size={14} /> {t("detail.edit")}</button>
          <button className="btn-ghost" onClick={handleArchive}><Archive size={14} /> {t("runs.archive")}</button>
        </div>
      </div>

      {actionError && <div className="empty-note mb-4"><Info size={14} />{actionError}</div>}

      {editing && (
        <form className="card mb-4" onSubmit={handleSaveEdit}>
          <div className="card-title-group mb-3">
            <Edit3 size={15} />
            <span className="card-title">{t("detail.editTitle")}</span>
          </div>
          <label className="block text-[12.5px] text-muted">
            {t("detail.field.name")}
            <input
              className="mt-1 block w-full rounded-lg border border-border bg-elevated-2 px-3 py-2 text-[13px] text-text outline-none"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              required
            />
          </label>
          <label className="mt-3 block text-[12.5px] text-muted">
            {t("runs.form.description")}
            <input
              className="mt-1 block w-full rounded-lg border border-border bg-elevated-2 px-3 py-2 text-[13px] text-text outline-none"
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
            />
          </label>
          <div className="mt-3 flex gap-2">
            <button type="submit" className="btn-primary" disabled={savingEdit}>{savingEdit ? t("detail.saving") : t("models.save")}</button>
            <button type="button" className="btn-ghost" onClick={() => setEditing(false)}>{t("runs.cancel")}</button>
          </div>
        </form>
      )}

      <div className="mb-1 flex gap-1 border-b border-border">
        {TABS.map((item) => (
          <button
            key={item.key}
            className={
              "-mb-px flex cursor-pointer items-center gap-1.5 border-b-2 bg-transparent px-3.5 py-2.5 text-[13.5px] " +
              (tab === item.key ? "border-accent-strong font-semibold text-accent-strong" : "border-transparent text-muted")
            }
            onClick={() => setTab(item.key)}
          >
            <item.icon size={14} /> {t(item.labelKey)}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="grid grid-cols-[1.1fr_1fr] items-start gap-[18px] max-[1100px]:grid-cols-1 mt-4">
          <div className="card">
            <div className="card-title-group mb-3">
              <FlaskConical size={15} />
              <span className="card-title">{t("detail.info")}</span>
            </div>
            <table>
              <tbody>
                <tr><td className="w-[120px] px-1.5 py-2.5 text-[13px] align-top text-muted">{t("detail.field.name")}</td><td className="px-1.5 py-2.5 text-[13px] align-top">{run.name}</td></tr>
                <tr><td className="w-[120px] px-1.5 py-2.5 text-[13px] align-top text-muted">{t("runs.form.description")}</td><td className="px-1.5 py-2.5 text-[13px] align-top">{run.description || "—"}</td></tr>
                <tr><td className="w-[120px] px-1.5 py-2.5 text-[13px] align-top text-muted">{t("table.seed")}</td><td className="px-1.5 py-2.5 text-[13px] align-top">{run.seed}</td></tr>
                <tr><td className="w-[120px] px-1.5 py-2.5 text-[13px] align-top text-muted">{t("table.evalSet")}</td><td className="px-1.5 py-2.5 text-[13px] align-top">{run.evalSet}</td></tr>
                <tr><td className="w-[120px] px-1.5 py-2.5 text-[13px] align-top text-muted">{t("detail.field.initialPose")}</td><td className="px-1.5 py-2.5 text-[13px] align-top">{run.initialPose}</td></tr>
                <tr><td className="w-[120px] px-1.5 py-2.5 text-[13px] align-top text-muted">{t("table.envVersion")}</td><td className="px-1.5 py-2.5 text-[13px] align-top"><span className="rounded-[5px] border border-border bg-elevated-2 px-1.5 py-0.5 text-[11.5px]">{run.envVersion}</span></td></tr>
                <tr><td className="w-[120px] px-1.5 py-2.5 text-[13px] align-top text-muted">{t("detail.field.codeVersion")}</td><td className="px-1.5 py-2.5 text-[13px] align-top">{run.codeVersion ? <span className="rounded-[5px] border border-border bg-elevated-2 px-1.5 py-0.5 text-[11.5px]">{run.codeVersion}</span> : "—"}</td></tr>
                <tr><td className="w-[120px] px-1.5 py-2.5 text-[13px] align-top text-muted">{t("table.createdAt")}</td><td className="px-1.5 py-2.5 text-[13px] align-top">{run.createdAt?.replace("T", " ").slice(0, 16)}</td></tr>
              </tbody>
            </table>
          </div>

          <div className="card">
            <div className="card-title-group mb-3">
              <BarChart3 size={15} />
              <span className="card-title">{t("detail.evalSummary")}</span>
            </div>
            {summary && summary.totalEpisodes > 0 ? (
              <>
                <div className="flex gap-6">
                  <div>
                    <div className="mb-1 text-xs text-muted">{t("table.successRate")}</div>
                    <div className="text-[21px] font-bold">
                      {(summary.successRate * 100).toFixed(1)}% <span className="text-xs font-normal text-muted">({summary.successCount} / {summary.totalEpisodes})</span>
                    </div>
                  </div>
                  {summary.avgSteps != null && (
                    <div>
                      <div className="mb-1 text-xs text-muted">{t("detail.avgSteps")}</div>
                      <div className="text-[21px] font-bold">{summary.avgSteps.toFixed(1)} <span className="text-xs font-normal text-muted">step</span></div>
                    </div>
                  )}
                </div>

                {failureEntries.length > 0 && (
                  <>
                    <div className="relative mt-4 flex justify-center">
                      <ResponsiveContainer width={140} height={140}>
                        <PieChart>
                          <Pie data={failureEntries.map(([k, v]) => ({ name: failLabel(k), count: v }))} dataKey="count" innerRadius={44} outerRadius={65} paddingAngle={2} stroke="none">
                            {failureEntries.map((_, i) => (
                              <Cell key={i} fill={FAIL_COLORS[i % FAIL_COLORS.length]} />
                            ))}
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
                        <div className="text-lg font-bold">{t("detail.episodeCount", { count: summary.totalEpisodes })}</div>
                        <div className="text-[11px] text-muted">{t("detail.evalLabel")}</div>
                      </div>
                    </div>
                    <ul className="mt-3.5 flex flex-col gap-[9px] list-none p-0 text-[12.5px]">
                      {failureEntries.map(([k, v], i) => (
                        <li key={k} className="flex items-center gap-[7px]">
                          <span className="h-2 w-2 flex-shrink-0 rounded-[2px]" style={{ background: FAIL_COLORS[i % FAIL_COLORS.length] }} />
                          <span className="flex-1 text-text">{failLabel(k)}</span>
                          <span className="font-bold">{t("detail.episodeCount", { count: v })}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </>
            ) : (
              <div className="empty-note"><Info size={14} />{t("detail.noEpisodes")}</div>
            )}
          </div>

          {/* 실행 파라미터: DB의 config_json을 그대로 펴서 보여준다 (수집기가 보낸 값) */}
          <div className="card max-[1100px]:col-span-1 col-span-2">
            <div className="card-title-group mb-1">
              <SlidersHorizontal size={15} />
              <span className="card-title">{t("detail.config.title")}</span>
            </div>
            <p className="card-sub mb-2.5">{t("detail.config.sub")}</p>
            <RunConfig configJson={run.configJson} />
          </div>
        </div>
      )}

      {tab === "episodes" && (
        <div className="card mt-4">
          <div className="card-header">
            <div className="card-title-group">
              <Layers size={15} />
              <span className="card-title">{t("detail.episodesTitle", { count: episodePage.total || episodes.length })}</span>
            </div>
            {episodes.length > 0 && (
              <a className="icon-btn" href={episodesCsvUrl(id, lang)}>
                <Download size={14} /> {t("export.csv")}
              </a>
            )}
          </div>
          {episodes.length === 0 ? (
            <div className="empty-note"><Info size={14} />{t("detail.noEpisodes")}</div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={chartData} margin={{ top: 4, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
                  <XAxis dataKey="episodeNo" tick={{ fill: "var(--color-muted)", fontSize: 11 }} />
                  <YAxis tick={{ fill: "var(--color-muted)", fontSize: 11 }} />
                  <Tooltip contentStyle={{ background: "var(--color-elevated-2)", border: "1px solid var(--color-border)", borderRadius: 8, fontSize: 12 }} />
                  <Line type="monotone" dataKey="reward" stroke="var(--color-accent-strong)" dot={false} strokeWidth={2} name={t("detail.rewardSeries")} />
                </LineChart>
              </ResponsiveContainer>

              {videoAttachments.length === 0 && (
                <div className="empty-note mt-3">
                  <Info size={14} />
                  {t("detail.videoHint")}
                </div>
              )}

              <div className="scroll-x mt-3">
                <table>
                  <thead>
                    <tr>
                      <th>{t("detail.col.episode")}</th>
                      <th>{t("detail.col.success")}</th>
                      <th>{t("detail.col.failureType")}</th>
                      <th>{t("detail.col.reward")}</th>
                      <th>{t("detail.col.steps")}</th>
                      <th>{t("detail.col.video")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {episodePage.items.map((e) => (
                      <tr key={e.episodeNo}>
                        <td>#{String(e.episodeNo).padStart(3, "0")}</td>
                        <td>{e.success ? <span className="text-success font-bold">{t("detail.success")}</span> : <span className="text-danger font-bold">{t("detail.failure")}</span>}</td>
                        <td>{e.failureType ? failLabel(e.failureType) : "—"}</td>
                        <td>{e.rewardSum.toFixed(2)}</td>
                        <td>{e.steps}</td>
                        <td>
                          {e.videoUrl ? (
                            <a className="icon-btn-plain" href={e.videoUrl} target="_blank" rel="noreferrer" title={t("detail.playVideo")} aria-label={t("detail.playVideo")}><Play size={14} /></a>
                          ) : !e.success && videoAttachments.length > 0 ? (
                            linkingNo === e.episodeNo ? (
                              <div className="flex items-center gap-1">
                                <select
                                  className="rounded-md border border-border bg-elevated-2 px-1.5 py-1 text-[11.5px] text-text"
                                  value={linkAttachmentId}
                                  aria-label={t("detail.pickVideo")}
                                  onChange={(ev) => setLinkAttachmentId(ev.target.value)}
                                >
                                  <option value="">{t("detail.pickVideo")}</option>
                                  {videoAttachments.map((a) => (
                                    <option key={a.attachmentId} value={a.attachmentId}>{a.originalName}</option>
                                  ))}
                                </select>
                                <button type="button" className="icon-btn-plain" title={t("detail.link")} aria-label={t("detail.link")} onClick={() => handleLinkVideo(e.episodeNo)}><Link2 size={14} /></button>
                                <button type="button" className="icon-btn-plain" title={t("runs.cancel")} aria-label={t("runs.cancel")} onClick={() => { setLinkingNo(null); setLinkAttachmentId(""); }}><X size={14} /></button>
                              </div>
                            ) : (
                              <button type="button" className="icon-btn" onClick={() => setLinkingNo(e.episodeNo)}><Link2 size={13} /> {t("detail.link")}</button>
                            )
                          ) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {episodePage.totalPages > 1 && (
                <nav className="mt-3 flex items-center justify-center gap-2 text-[12.5px]" aria-label={t("page.label")}>
                  <button
                    className="icon-btn"
                    onClick={() => setEpPage((p) => Math.max(0, p - 1))}
                    disabled={epPage === 0}
                    aria-label={t("page.prev")}
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <span className="text-muted">{t("page.of", { page: epPage + 1, total: episodePage.totalPages })}</span>
                  <button
                    className="icon-btn"
                    onClick={() => setEpPage((p) => Math.min(episodePage.totalPages - 1, p + 1))}
                    disabled={epPage >= episodePage.totalPages - 1}
                    aria-label={t("page.next")}
                  >
                    <ChevronRight size={14} />
                  </button>
                </nav>
              )}
            </>
          )}
        </div>
      )}

      {tab === "attachments" && (
        <div className="card mt-4">
          <div className="card-header">
            <div className="card-title-group">
              <Paperclip size={15} />
              <span className="card-title">{t("detail.attachTitle", { count: attachments.length })}</span>
            </div>
            <button className="icon-btn" onClick={() => setShowUpload((v) => !v)}>
              {showUpload ? <X size={13} /> : <Plus size={13} />} {showUpload ? t("runs.cancel") : t("detail.addFile")}
            </button>
          </div>

          {showUpload && (
            <form className="mb-3.5 flex items-end gap-2.5 rounded-lg border border-border bg-elevated-2 p-3" onSubmit={handleUpload}>
              <label className="text-[12.5px] text-muted">
                {t("models.file")}
                <input ref={fileRef} type="file" className="mt-1 block text-[13px] text-text" required />
              </label>
              <label className="text-[12.5px] text-muted">
                {t("runs.form.kind")}
                <select
                  className="mt-1 block rounded-lg border border-border bg-elevated px-3 py-2 text-[13px] text-text outline-none"
                  value={uploadKind}
                  onChange={(e) => setUploadKind(e.target.value)}
                >
                  <option value="VIDEO">VIDEO</option>
                  <option value="LOG">LOG</option>
                  <option value="CONFIG">CONFIG</option>
                </select>
              </label>
              <button type="submit" className="btn-primary" disabled={uploading}>{uploading ? t("models.uploading") : t("models.uploadSubmit")}</button>
              {uploadError && <span className="text-xs text-danger">{uploadError}</span>}
            </form>
          )}

          {attachments.length === 0 ? (
            <div className="empty-note"><Info size={14} />{t("detail.noAttachments")}</div>
          ) : (
            <ul className="flex flex-col gap-2 list-none p-0 m-0">
              {attachments.map((a) => (
                <li key={a.attachmentId} className="flex items-center gap-2.5 rounded-lg border border-border bg-elevated-2 px-3 py-2.5">
                  <div className="flex h-[30px] w-[30px] flex-shrink-0 items-center justify-center rounded-[7px] bg-accent/10 text-accent-strong">
                    {a.kind === "VIDEO" ? <Play size={14} /> : <Paperclip size={14} />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-semibold">{a.originalName}</div>
                    <div className="mt-px text-[11.5px] text-muted">{a.kind} · {(a.size / 1024).toFixed(1)} KB</div>
                  </div>
                  <div className="flex flex-shrink-0 gap-1.5">
                    <a
                      className="icon-btn-plain"
                      href={attachmentFileUrl(a.attachmentId)}
                      target="_blank"
                      rel="noreferrer"
                      title={a.kind === "VIDEO" ? t("detail.openVideo") : t("models.download")}
                      aria-label={a.kind === "VIDEO" ? t("detail.openVideo") : t("models.download")}
                    >
                      {a.kind === "VIDEO" ? <ExternalLink size={14} /> : <Download size={14} />}
                    </a>
                    <button
                      className="icon-btn-plain"
                      title={t("models.delete")}
                      aria-label={t("models.delete")}
                      onClick={() => handleDeleteAttachment(a.attachmentId)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Layout>
  );
}

/** 실행 파라미터 표. 기록이 없으면 안내, JSON이 아니면 원문을 보여준다. */
function RunConfig({ configJson }) {
  const { t } = useI18n();
  const { entries, raw, invalid } = parseConfig(configJson);

  if (!raw) {
    return <div className="empty-note"><Info size={14} />{t("detail.config.empty")}</div>;
  }
  if (invalid) {
    return (
      <>
        <div className="empty-note mb-2"><Info size={14} />{t("detail.config.invalid")}</div>
        <pre className="overflow-x-auto rounded-lg border border-border bg-elevated-2 p-3 font-mono text-[11.5px] text-muted">{raw}</pre>
      </>
    );
  }
  return (
    <div className="scroll-x">
      <table>
        <thead>
          <tr>
            <th>{t("config.key")}</th>
            <th>{t("config.value")}</th>
          </tr>
        </thead>
        <tbody>
          {entries.map(([key, value]) => (
            <tr key={key}>
              <td className="font-mono text-[12px]">{key}</td>
              <td className="font-semibold">{formatConfigValue(value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
