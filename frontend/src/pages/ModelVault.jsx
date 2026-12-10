import { useEffect, useRef, useState } from "react";
import { Search, Plus, Box, Download, Trash2, Edit3, Check, FlaskConical, X } from "lucide-react";
import Layout from "../components/Layout";
import { listModels, uploadModel, deleteModel, updateModelDescription, modelFileUrl } from "../api/models";
import { listRuns } from "../api/runs";
import { ApiError } from "../api/client";

// Tailwind: className은 전부 Tailwind 유틸리티. "card", "btn-ghost", "icon-btn-plain" 같은 단어형 클래스는
// 순수 CSS가 아니라 src/index.css의 @layer components에서 @apply로 정의한 Tailwind 조합임.
export default function ModelVault() {
  const [models, setModels] = useState([]);
  const [runs, setRuns] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [query, setQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState("");

  const fileRef = useRef(null);
  const [version, setVersion] = useState("");
  const [description, setDescription] = useState("");
  const [sourceRunId, setSourceRunId] = useState("");

  const [editingDescription, setEditingDescription] = useState(false);
  const [descriptionDraft, setDescriptionDraft] = useState("");

  async function reload() {
    const data = await listModels();
    setModels(data);
  }

  useEffect(() => {
    reload();
    listRuns({ archived: false }).then(setRuns);
  }, []);

  const selected = models.find((m) => m.id === selectedId);
  const filtered = models.filter((m) => m.originalName.toLowerCase().includes(query.toLowerCase()));

  function runName(id) {
    return runs.find((r) => r.id === id)?.name ?? `#${id}`;
  }

  async function handleUpload(e) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setFormError("업로드할 파일을 선택하세요.");
      return;
    }
    setUploading(true);
    setFormError("");
    try {
      await uploadModel({ file, version, description, sourceRunId: sourceRunId || undefined });
      setShowForm(false);
      setVersion("");
      setDescription("");
      setSourceRunId("");
      if (fileRef.current) fileRef.current.value = "";
      await reload();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "업로드에 실패했습니다.");
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(modelId) {
    if (!window.confirm("이 모델을 삭제하시겠습니까?")) return;
    await deleteModel(modelId);
    if (selectedId === modelId) setSelectedId(null);
    await reload();
  }

  function startEditDescription() {
    setDescriptionDraft(selected.description || "");
    setEditingDescription(true);
  }

  async function handleSaveDescription() {
    await updateModelDescription(selected.id, descriptionDraft);
    setEditingDescription(false);
    await reload();
  }

  return (
    <Layout crumbs={["개요", "모델 보관함"]}>
      <div className="mb-4 flex items-start justify-between">
        <div>
          <h1 className="page-title">모델 보관함</h1>
          <p className="page-subtitle">로봇팔 실험에서 생성한 ONNX 모델과 관련 실행(run)을 저장하고 관리합니다.</p>
        </div>
        <button className="btn-primary" onClick={() => setShowForm((v) => !v)}>
          {showForm ? <X size={16} /> : <Plus size={16} />} {showForm ? "취소" : "모델 업로드"}
        </button>
      </div>

      {showForm && (
        <form className="card mb-4" onSubmit={handleUpload}>
          <div className="card-title-group mb-3">
            <Box size={15} />
            <span className="card-title">모델 업로드</span>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <label className="text-[12.5px] text-muted">
              파일
              <input ref={fileRef} type="file" className="mt-1 block w-full text-[13px] text-text" required />
            </label>
            <label className="text-[12.5px] text-muted">
              버전
              <input className="mt-1 block w-full rounded-lg border border-border bg-elevated-2 px-3 py-2 text-[13px] text-text outline-none" value={version} onChange={(e) => setVersion(e.target.value)} placeholder="v1.0.0" />
            </label>
            <label className="text-[12.5px] text-muted">
              원본 실험 (학습 run)
              <select className="mt-1 block w-full rounded-lg border border-border bg-elevated-2 px-3 py-2 text-[13px] text-text outline-none" value={sourceRunId} onChange={(e) => setSourceRunId(e.target.value)}>
                <option value="">선택 안 함</option>
                {runs.map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
            </label>
            <label className="col-span-3 text-[12.5px] text-muted">
              설명
              <input className="mt-1 block w-full rounded-lg border border-border bg-elevated-2 px-3 py-2 text-[13px] text-text outline-none" value={description} onChange={(e) => setDescription(e.target.value)} />
            </label>
          </div>
          {formError && <div className="mt-2 text-xs text-danger">{formError}</div>}
          <button type="submit" className="btn-primary mt-4" disabled={uploading}>
            {uploading ? "업로드 중..." : "업로드"}
          </button>
        </form>
      )}

      <div className="mb-4 flex flex-wrap gap-2.5">
        <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-lg border border-border bg-elevated px-3 py-2 text-muted">
          <Search size={14} />
          <input className="flex-1 border-none bg-transparent text-[13px] text-text outline-none" placeholder="파일명 검색" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <span className="ml-auto self-center text-[12.5px] text-muted">총 {filtered.length}개 모델</span>
      </div>

      <div className="card">
        {filtered.length === 0 ? (
          <div className="empty-note">등록된 모델이 없습니다.</div>
        ) : (
          <div className="scroll-x">
            <table>
              <thead>
                <tr>
                  <th>파일명</th>
                  <th>버전</th>
                  <th>원본 실험</th>
                  <th>파일 크기</th>
                  <th>SHA-256</th>
                  <th>업로드일</th>
                  <th>작업</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((m) => (
                  <tr
                    key={m.id}
                    className={"cursor-pointer" + (m.id === selectedId ? " bg-accent/10" : "")}
                    onClick={() => setSelectedId(m.id)}
                  >
                    <td><span className="inline-flex items-center gap-1.5 font-semibold"><Box size={13} /> {m.originalName}</span></td>
                    <td><span className="rounded-[5px] border border-border bg-elevated-2 px-1.5 py-0.5 text-[11.5px]">{m.version}</span></td>
                    <td>{m.sourceRunId ? <span className="inline-flex items-center gap-1.5 font-semibold"><FlaskConical size={12} /> {runName(m.sourceRunId)}</span> : "—"}</td>
                    <td>{(m.size / (1024 * 1024)).toFixed(1)} MB</td>
                    <td className="font-mono text-[11.5px]">{m.sha256.slice(0, 16)}...</td>
                    <td className="text-muted">{m.uploadedAt?.replace("T", " ").slice(0, 16)}</td>
                    <td>
                      <div className="flex gap-1">
                        <a className="icon-btn-plain" href={modelFileUrl(m.id)} onClick={(e) => e.stopPropagation()}><Download size={14} /></a>
                        <button className="icon-btn-plain" onClick={(e) => { e.stopPropagation(); handleDelete(m.id); }}><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && (
        <div className="card mt-[18px]">
          <div className="card-header">
            <div className="card-title-group">
              <Box size={16} color="var(--color-accent-strong)" />
              <span className="card-title">모델 상세 정보</span>
              <span className="font-bold">{selected.originalName}</span>
              <span className="rounded-[5px] border border-border bg-elevated-2 px-1.5 py-0.5 text-[11.5px]">{selected.version}</span>
            </div>
          </div>

          <table>
            <tbody>
              <tr>
                <td className="w-[140px] px-1.5 py-2.5 text-[13px] align-top text-muted">설명</td>
                <td className="px-1.5 py-2.5 text-[13px] align-top">
                  {editingDescription ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        className="flex-1 rounded-lg border border-border bg-elevated-2 px-2.5 py-1.5 text-[13px] text-text outline-none"
                        value={descriptionDraft}
                        onChange={(e) => setDescriptionDraft(e.target.value)}
                        autoFocus
                      />
                      <button className="icon-btn-plain" onClick={handleSaveDescription}><Check size={14} /></button>
                      <button className="icon-btn-plain" onClick={() => setEditingDescription(false)}><X size={14} /></button>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      {selected.description || "—"}
                      <button className="icon-btn-plain" onClick={startEditDescription}><Edit3 size={12} /></button>
                    </span>
                  )}
                </td>
              </tr>
              <tr><td className="w-[140px] px-1.5 py-2.5 text-[13px] align-top text-muted">SHA-256</td><td className="px-1.5 py-2.5 text-[13px] align-top font-mono text-[11.5px]">{selected.sha256}</td></tr>
              <tr><td className="w-[140px] px-1.5 py-2.5 text-[13px] align-top text-muted">파일 크기</td><td className="px-1.5 py-2.5 text-[13px] align-top">{selected.size.toLocaleString()} bytes</td></tr>
              <tr><td className="w-[140px] px-1.5 py-2.5 text-[13px] align-top text-muted">업로드일</td><td className="px-1.5 py-2.5 text-[13px] align-top">{selected.uploadedAt?.replace("T", " ").slice(0, 16)}</td></tr>
              <tr><td className="w-[140px] px-1.5 py-2.5 text-[13px] align-top text-muted">원본 실험 (학습)</td><td className="px-1.5 py-2.5 text-[13px] align-top">{selected.sourceRunId ? runName(selected.sourceRunId) : "—"}</td></tr>
              <tr>
                <td className="w-[140px] px-1.5 py-2.5 text-[13px] align-top text-muted">이 모델로 평가한 실험</td>
                <td className="px-1.5 py-2.5 text-[13px] align-top">
                  {selected.usedByRunIds.length === 0 ? "—" : selected.usedByRunIds.map((id) => runName(id)).join(", ")}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </Layout>
  );
}
