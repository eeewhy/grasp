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
} from "../api/episodes";
import { ApiError } from "../api/client";

const TABS = [
  { key: "overview", label: "개요", icon: Info },
  { key: "episodes", label: "회차 기록", icon: Layers },
  { key: "attachments", label: "첨부파일", icon: Paperclip },
];

const FAIL_COLORS = ["var(--color-accent)", "var(--color-info)", "var(--color-muted-blue)"];
const FAIL_LABEL = { COLLISION: "충돌 (Collision)", DROP: "낙하 (Drop)", TIMEOUT: "시간 초과 (Timeout)" };

// Tailwind: className은 전부 Tailwind 유틸리티. "card", "btn-ghost", "page-title" 같은 단어형 클래스는
// 순수 CSS가 아니라 src/index.css의 @layer components에서 @apply로 정의한 Tailwind 조합임.
export default function RunDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState("overview");

  const [run, setRun] = useState(null);
  const [summary, setSummary] = useState(null);
  const [episodes, setEpisodes] = useState([]);
  const [attachments, setAttachments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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
    reload()
      .catch(() => setError("실험 상세 정보를 불러오지 못했습니다."))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function handleArchive() {
    if (!window.confirm("이 실험을 보관(아카이브)하시겠습니까?")) return;
    await archiveRun(id);
    navigate("/runs");
  }

  function startEdit() {
    setEditName(run.name);
    setEditDescription(run.description || "");
    setEditing(true);
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    setSavingEdit(true);
    try {
      const updated = await updateRun(id, { name: editName, description: editDescription });
      setRun(updated);
      setEditing(false);
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleUpload(e) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setUploadError("업로드할 파일을 선택하세요.");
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
      setUploadError(err instanceof ApiError ? err.message : "업로드에 실패했습니다.");
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteAttachment(attachmentId) {
    if (!window.confirm("이 첨부파일을 삭제하시겠습니까?")) return;
    await deleteAttachment(attachmentId);
    await reload();
  }

  async function handleLinkVideo(episodeNo) {
    if (!linkAttachmentId) return;
    await linkVideo(id, episodeNo, Number(linkAttachmentId));
    setLinkingNo(null);
    setLinkAttachmentId("");
    await reload();
  }

  if (loading) return <Layout crumbs={["실험 목록", id]}><div className="empty-note"><Info size={14} />불러오는 중...</div></Layout>;
  if (error || !run) return <Layout crumbs={["실험 목록", id]}><div className="empty-note"><Info size={14} />{error || "실험을 찾을 수 없습니다."}</div></Layout>;

  const failureEntries = summary ? Object.entries(summary.failureCounts) : [];
  const chartData = episodes.map((e) => ({ episodeNo: e.episodeNo, reward: e.rewardSum }));
  const videoAttachments = attachments.filter((a) => a.kind === "VIDEO");

  return (
    <Layout crumbs={["실험 목록", run.name]}>
      <div className="flex items-start justify-between">
        <div>
          <h1 className="page-title flex items-center gap-2.5">
            실험 상세: {run.name}
            <Badge kind={run.kind} />
            <Badge kind={run.method} />
            <Badge kind={run.source} />
          </h1>
          <p className="page-subtitle">로봇팔 파지 정책의 학습 및 평가 실험 상세 정보를 확인합니다.</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={startEdit}><Edit3 size={14} /> 수정</button>
          <button className="btn-ghost" onClick={handleArchive}><Archive size={14} /> 보관</button>
        </div>
      </div>

      {editing && (
        <form className="card mb-4" onSubmit={handleSaveEdit}>
          <div className="card-title-group mb-3">
            <Edit3 size={15} />
            <span className="card-title">실험 이름·설명 수정</span>
          </div>
          <label className="block text-[12.5px] text-muted">
            이름
            <input
              className="mt-1 block w-full rounded-lg border border-border bg-elevated-2 px-3 py-2 text-[13px] text-text outline-none"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              required
            />
          </label>
          <label className="mt-3 block text-[12.5px] text-muted">
            설명
            <input
              className="mt-1 block w-full rounded-lg border border-border bg-elevated-2 px-3 py-2 text-[13px] text-text outline-none"
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
            />
          </label>
          <div className="mt-3 flex gap-2">
            <button type="submit" className="btn-primary" disabled={savingEdit}>{savingEdit ? "저장 중..." : "저장"}</button>
            <button type="button" className="btn-ghost" onClick={() => setEditing(false)}>취소</button>
          </div>
        </form>
      )}

      <div className="mb-1 flex gap-1 border-b border-border">
        {TABS.map((t) => (
          <button
            key={t.key}
            className={
              "-mb-px flex cursor-pointer items-center gap-1.5 border-b-2 bg-transparent px-3.5 py-2.5 text-[13.5px] " +
              (tab === t.key ? "border-accent-strong font-semibold text-accent-strong" : "border-transparent text-muted")
            }
            onClick={() => setTab(t.key)}
          >
            <t.icon size={14} /> {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="grid grid-cols-[1.1fr_1fr] items-start gap-[18px] max-[1100px]:grid-cols-1 mt-4">
          <div className="card">
            <div className="card-title-group mb-3">
              <FlaskConical size={15} />
              <span className="card-title">실험 정보</span>
            </div>
            <table>
              <tbody>
                <tr><td className="w-[120px] px-1.5 py-2.5 text-[13px] align-top text-muted">이름</td><td className="px-1.5 py-2.5 text-[13px] align-top">{run.name}</td></tr>
                <tr><td className="w-[120px] px-1.5 py-2.5 text-[13px] align-top text-muted">설명</td><td className="px-1.5 py-2.5 text-[13px] align-top">{run.description || "—"}</td></tr>
                <tr><td className="w-[120px] px-1.5 py-2.5 text-[13px] align-top text-muted">시드</td><td className="px-1.5 py-2.5 text-[13px] align-top">{run.seed}</td></tr>
                <tr><td className="w-[120px] px-1.5 py-2.5 text-[13px] align-top text-muted">평가 세트</td><td className="px-1.5 py-2.5 text-[13px] align-top">{run.evalSet}</td></tr>
                <tr><td className="w-[120px] px-1.5 py-2.5 text-[13px] align-top text-muted">초기 자세</td><td className="px-1.5 py-2.5 text-[13px] align-top">{run.initialPose}</td></tr>
                <tr><td className="w-[120px] px-1.5 py-2.5 text-[13px] align-top text-muted">환경 버전</td><td className="px-1.5 py-2.5 text-[13px] align-top"><span className="rounded-[5px] border border-border bg-elevated-2 px-1.5 py-0.5 text-[11.5px]">{run.envVersion}</span></td></tr>
                <tr><td className="w-[120px] px-1.5 py-2.5 text-[13px] align-top text-muted">코드 버전</td><td className="px-1.5 py-2.5 text-[13px] align-top">{run.codeVersion ? <span className="rounded-[5px] border border-border bg-elevated-2 px-1.5 py-0.5 text-[11.5px]">{run.codeVersion}</span> : "—"}</td></tr>
                <tr><td className="w-[120px] px-1.5 py-2.5 text-[13px] align-top text-muted">생성일</td><td className="px-1.5 py-2.5 text-[13px] align-top">{run.createdAt?.replace("T", " ").slice(0, 16)}</td></tr>
              </tbody>
            </table>
          </div>

          <div className="card">
            <div className="card-title-group mb-3">
              <BarChart3 size={15} />
              <span className="card-title">평가 요약</span>
            </div>
            {summary && summary.totalEpisodes > 0 ? (
              <>
                <div className="flex gap-6">
                  <div>
                    <div className="mb-1 text-xs text-muted">성공률</div>
                    <div className="text-[21px] font-bold">
                      {(summary.successRate * 100).toFixed(1)}% <span className="text-xs font-normal text-muted">({summary.successCount} / {summary.totalEpisodes})</span>
                    </div>
                  </div>
                  {summary.avgSteps != null && (
                    <div>
                      <div className="mb-1 text-xs text-muted">평균 단계 수</div>
                      <div className="text-[21px] font-bold">{summary.avgSteps.toFixed(1)} <span className="text-xs font-normal text-muted">step</span></div>
                    </div>
                  )}
                </div>

                {failureEntries.length > 0 && (
                  <>
                    <div className="relative mt-4 flex justify-center">
                      <ResponsiveContainer width={140} height={140}>
                        <PieChart>
                          <Pie data={failureEntries.map(([k, v]) => ({ name: k, count: v }))} dataKey="count" innerRadius={44} outerRadius={65} paddingAngle={2} stroke="none">
                            {failureEntries.map((_, i) => (
                              <Cell key={i} fill={FAIL_COLORS[i % FAIL_COLORS.length]} />
                            ))}
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
                        <div className="text-lg font-bold">{summary.totalEpisodes}회</div>
                        <div className="text-[11px] text-muted">평가</div>
                      </div>
                    </div>
                    <ul className="mt-3.5 flex flex-col gap-[9px] list-none p-0 text-[12.5px]">
                      {failureEntries.map(([k, v], i) => (
                        <li key={k} className="flex items-center gap-[7px]">
                          <span className="h-2 w-2 flex-shrink-0 rounded-[2px]" style={{ background: FAIL_COLORS[i % FAIL_COLORS.length] }} />
                          <span className="flex-1 text-text">{FAIL_LABEL[k] || k}</span>
                          <span className="font-bold">{v}회</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </>
            ) : (
              <div className="empty-note"><Info size={14} />아직 수집된 회차가 없습니다.</div>
            )}
          </div>
        </div>
      )}

      {tab === "episodes" && (
        <div className="card mt-4">
          <div className="card-title-group mb-3">
            <Layers size={15} />
            <span className="card-title">회차 기록 (총 {episodes.length}개)</span>
          </div>
          {episodes.length === 0 ? (
            <div className="empty-note"><Info size={14} />아직 수집된 회차가 없습니다.</div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={chartData} margin={{ top: 4, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
                  <XAxis dataKey="episodeNo" tick={{ fill: "var(--color-muted)", fontSize: 11 }} />
                  <YAxis tick={{ fill: "var(--color-muted)", fontSize: 11 }} />
                  <Tooltip contentStyle={{ background: "var(--color-elevated-2)", border: "1px solid var(--color-border)", borderRadius: 8, fontSize: 12 }} />
                  <Line type="monotone" dataKey="reward" stroke="var(--color-accent-strong)" dot={false} strokeWidth={2} name="회차별 보상 합계" />
                </LineChart>
              </ResponsiveContainer>

              {videoAttachments.length === 0 && (
                <div className="empty-note mt-3">
                  <Info size={14} />
                  실패 회차에 영상을 연결하려면 먼저 "첨부파일" 탭에서 영상(VIDEO)을 업로드하세요.
                </div>
              )}

              <div className="scroll-x mt-3">
                <table>
                  <thead>
                    <tr>
                      <th>회차</th>
                      <th>성공 여부</th>
                      <th>실패 유형</th>
                      <th>보상 합계</th>
                      <th>단계 수</th>
                      <th>영상</th>
                    </tr>
                  </thead>
                  <tbody>
                    {episodes.map((e) => (
                      <tr key={e.episodeNo}>
                        <td>#{String(e.episodeNo).padStart(3, "0")}</td>
                        <td>{e.success ? <span className="text-success font-bold">✓ 성공</span> : <span className="text-danger font-bold">✕ 실패</span>}</td>
                        <td>{e.failureType ? FAIL_LABEL[e.failureType] : "—"}</td>
                        <td>{e.rewardSum.toFixed(2)}</td>
                        <td>{e.steps}</td>
                        <td>
                          {e.videoUrl ? (
                            <a className="icon-btn-plain" href={e.videoUrl} target="_blank" rel="noreferrer"><Play size={14} /></a>
                          ) : !e.success && videoAttachments.length > 0 ? (
                            linkingNo === e.episodeNo ? (
                              <div className="flex items-center gap-1">
                                <select
                                  className="rounded-md border border-border bg-elevated-2 px-1.5 py-1 text-[11.5px] text-text"
                                  value={linkAttachmentId}
                                  onChange={(ev) => setLinkAttachmentId(ev.target.value)}
                                >
                                  <option value="">영상 선택</option>
                                  {videoAttachments.map((a) => (
                                    <option key={a.attachmentId} value={a.attachmentId}>{a.originalName}</option>
                                  ))}
                                </select>
                                <button type="button" className="icon-btn-plain" onClick={() => handleLinkVideo(e.episodeNo)}><Link2 size={14} /></button>
                                <button type="button" className="icon-btn-plain" onClick={() => { setLinkingNo(null); setLinkAttachmentId(""); }}><X size={14} /></button>
                              </div>
                            ) : (
                              <button type="button" className="icon-btn" onClick={() => setLinkingNo(e.episodeNo)}><Link2 size={13} /> 연결</button>
                            )
                          ) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {tab === "attachments" && (
        <div className="card mt-4">
          <div className="card-header">
            <div className="card-title-group">
              <Paperclip size={15} />
              <span className="card-title">첨부파일 (총 {attachments.length}개)</span>
            </div>
            <button className="icon-btn" onClick={() => setShowUpload((v) => !v)}>
              {showUpload ? <X size={13} /> : <Plus size={13} />} {showUpload ? "취소" : "파일 추가"}
            </button>
          </div>

          {showUpload && (
            <form className="mb-3.5 flex items-end gap-2.5 rounded-lg border border-border bg-elevated-2 p-3" onSubmit={handleUpload}>
              <label className="text-[12.5px] text-muted">
                파일
                <input ref={fileRef} type="file" className="mt-1 block text-[13px] text-text" required />
              </label>
              <label className="text-[12.5px] text-muted">
                종류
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
              <button type="submit" className="btn-primary" disabled={uploading}>{uploading ? "업로드 중..." : "업로드"}</button>
              {uploadError && <span className="text-xs text-danger">{uploadError}</span>}
            </form>
          )}

          {attachments.length === 0 ? (
            <div className="empty-note"><Info size={14} />첨부된 파일이 없습니다.</div>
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
                    <a className="icon-btn-plain" href={attachmentFileUrl(a.attachmentId)} target="_blank" rel="noreferrer">
                      {a.kind === "VIDEO" ? <ExternalLink size={14} /> : <Download size={14} />}
                    </a>
                    <button className="icon-btn-plain" onClick={() => handleDeleteAttachment(a.attachmentId)}><Trash2 size={14} /></button>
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
