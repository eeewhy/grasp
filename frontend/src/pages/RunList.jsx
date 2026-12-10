import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Plus, Play, BarChart3, Archive, Info, FlaskConical, X } from "lucide-react";
import Layout from "../components/Layout";
import Badge from "../components/Badge";
import { listRuns, createRun, archiveRun, getRunSummary } from "../api/runs";
import { ApiError } from "../api/client";

const EMPTY_FORM = {
  name: "",
  kind: "EVAL",
  method: "PPO",
  seed: 0,
  evalSet: "",
  initialPose: "",
  envVersion: "",
  description: "",
};

// Tailwind: className은 전부 Tailwind 유틸리티. "card", "btn-primary", "icon-btn" 같은 단어형 클래스는
// 순수 CSS가 아니라 src/index.css의 @layer components에서 @apply로 정의한 Tailwind 조합임.
export default function RunList() {
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [summary, setSummary] = useState(null);

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const navigate = useNavigate();

  async function reload() {
    setLoading(true);
    setError("");
    try {
      const data = await listRuns({ archived: false, kind: kindFilter || undefined });
      setRuns(data);
      if (data.length > 0 && !data.some((r) => r.id === selectedId)) {
        setSelectedId(data[0].id);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "실험 목록을 불러오지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    reload();
    // kindFilter가 바뀔 때마다 서버에 다시 요청한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kindFilter]);

  useEffect(() => {
    if (!selectedId) {
      setSummary(null);
      return;
    }
    getRunSummary(selectedId)
      .then(setSummary)
      .catch(() => setSummary(null));
  }, [selectedId]);

  const filtered = useMemo(
    () => runs.filter((r) => r.name.toLowerCase().includes(query.toLowerCase())),
    [runs, query]
  );

  const selected = runs.find((r) => r.id === selectedId);

  async function handleCreate(e) {
    e.preventDefault();
    setFormError("");
    setSubmitting(true);
    try {
      const created = await createRun({
        ...form,
        seed: Number(form.seed),
      });
      setShowForm(false);
      setForm(EMPTY_FORM);
      await reload();
      setSelectedId(created.id);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "실험 등록에 실패했습니다.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleArchive(runId) {
    if (!window.confirm("이 실험을 보관(아카이브)하시겠습니까?")) return;
    await archiveRun(runId);
    await reload();
  }

  return (
    <Layout crumbs={["개요", "실험 목록"]}>
      <div className="mb-4 flex items-start justify-between">
        <div>
          <h1 className="page-title">실험 목록</h1>
          <p className="page-subtitle">로봇팔 학습과 평가 실행(실험)을 관리하고, 결과를 조회·분석할 수 있습니다.</p>
        </div>
        <button className="btn-primary" onClick={() => setShowForm((v) => !v)}>
          {showForm ? <X size={16} /> : <Plus size={16} />} {showForm ? "취소" : "실험 등록"}
        </button>
      </div>

      {showForm && (
        <form className="card mb-4" onSubmit={handleCreate}>
          <div className="card-title-group mb-3">
            <FlaskConical size={15} />
            <span className="card-title">새 실험 등록</span>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <LabeledInput label="실험 이름" required value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
            <LabeledSelect label="종류" value={form.kind} onChange={(v) => setForm({ ...form, kind: v })} options={["TRAIN", "EVAL"]} />
            <LabeledSelect label="방법" value={form.method} onChange={(v) => setForm({ ...form, method: v })} options={["PPO", "FIXED"]} />
            <LabeledInput label="시드 (seed)" type="number" value={form.seed} onChange={(v) => setForm({ ...form, seed: v })} />
            <LabeledInput label="평가 세트 (evalSet)" required value={form.evalSet} onChange={(v) => setForm({ ...form, evalSet: v })} />
            <LabeledInput label="초기 자세 (initialPose)" required value={form.initialPose} onChange={(v) => setForm({ ...form, initialPose: v })} />
            <LabeledInput label="환경 버전 (envVersion)" required value={form.envVersion} onChange={(v) => setForm({ ...form, envVersion: v })} />
            <LabeledInput label="설명" value={form.description} onChange={(v) => setForm({ ...form, description: v })} />
          </div>
          {formError && <div className="mt-2 text-xs text-danger">{formError}</div>}
          <button type="submit" className="btn-primary mt-4" disabled={submitting}>
            {submitting ? "등록 중..." : "등록"}
          </button>
        </form>
      )}

      <div className="mb-4 flex flex-wrap gap-2.5">
        <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-lg border border-border bg-elevated px-3 py-2 text-muted">
          <Search size={14} />
          <input className="flex-1 border-none bg-transparent text-[13px] text-text outline-none" placeholder="실험명 검색..." value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <select
          className="rounded-lg border border-border bg-elevated px-2.5 py-2 text-[12.5px] text-muted"
          value={kindFilter}
          onChange={(e) => setKindFilter(e.target.value)}
        >
          <option value="">종류 전체 (TRAIN/EVAL)</option>
          <option value="TRAIN">TRAIN</option>
          <option value="EVAL">EVAL</option>
        </select>
      </div>

      {error && <div className="empty-note mb-4"><Info size={14} />{error}</div>}

      <div className="grid grid-cols-[2.3fr_1fr] items-start gap-[18px] max-[1200px]:grid-cols-1">
        <div className="card">
          <div className="card-header">
            <div className="card-title-group">
              <FlaskConical size={15} />
              <span className="card-title">실험 목록 (총 {filtered.length}개)</span>
            </div>
          </div>

          {loading ? (
            <div className="empty-note"><Info size={14} />불러오는 중...</div>
          ) : filtered.length === 0 ? (
            <div className="empty-note"><Info size={14} />등록된 실험이 없습니다. "실험 등록"으로 새 실험을 추가하세요.</div>
          ) : (
            <div className="scroll-x">
              <table>
                <thead>
                  <tr>
                    <th>실험명</th>
                    <th>종류</th>
                    <th>방법</th>
                    <th>시드</th>
                    <th>평가 세트</th>
                    <th>환경 버전</th>
                    <th>상태</th>
                    <th>생성일</th>
                    <th>작업</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => (
                    <tr
                      key={r.id}
                      className={"cursor-pointer" + (r.id === selectedId ? " bg-accent/10" : "")}
                      onClick={() => setSelectedId(r.id)}
                    >
                      <td>
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <FlaskConical size={13} /> {r.name}
                          {r.source === "SAMPLE" && <span className="text-[11.5px] font-semibold text-warning">SAMPLE</span>}
                        </span>
                      </td>
                      <td><Badge kind={r.kind} /></td>
                      <td><Badge kind={r.method} /></td>
                      <td>{r.seed}</td>
                      <td>{r.evalSet}</td>
                      <td><span className="rounded-[5px] border border-border bg-elevated-2 px-1.5 py-0.5 text-[11.5px]">{r.envVersion}</span></td>
                      <td><Badge kind={r.status} /></td>
                      <td className="text-muted">{r.createdAt?.replace("T", " ").slice(0, 16)}</td>
                      <td>
                        <div className="flex gap-1">
                          <button className="icon-btn-plain" onClick={(e) => { e.stopPropagation(); navigate(`/runs/${r.id}`); }}><BarChart3 size={14} /></button>
                          <button className="icon-btn-plain" onClick={(e) => { e.stopPropagation(); handleArchive(r.id); }}><Archive size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="empty-note mt-3">
            <Info size={14} />
            SAMPLE: 시스템 시연 및 예시를 위한 예시 실험 데이터로, 실제 연구 결과가 아닙니다.
          </div>
        </div>

        <div className="card sticky top-[18px]">
          <div className="card-title-group mb-3.5">
            <Info size={14} />
            <span className="card-title">선택한 실험 요약</span>
          </div>

          {selected && (
            <>
              <div className="mb-3.5 flex items-center gap-2.5 border-b border-border pb-3.5">
                <FlaskConical size={18} color="var(--color-accent-strong)" />
                <div>
                  <div className="flex items-center gap-1.5 text-[14.5px] font-bold">
                    {selected.name} {selected.source === "SAMPLE" && <span className="text-[11.5px] font-semibold text-warning">SAMPLE</span>}
                  </div>
                  <div className="mt-0.5 text-xs text-muted">
                    {selected.kind === "EVAL" ? "평가(EVAL)" : "학습(TRAIN)"} · {selected.method}
                  </div>
                </div>
                <Badge kind={selected.status} />
              </div>

              <dl className="flex flex-col gap-2">
                <div className="flex justify-between text-[13px]"><dt className="font-normal text-muted">성공률</dt><dd className="m-0 font-semibold">{summary ? `${(summary.successRate * 100).toFixed(1)}%` : "—"}</dd></div>
                <div className="flex justify-between text-[13px]"><dt className="font-normal text-muted">평가 세트</dt><dd className="m-0 font-semibold">{selected.evalSet}</dd></div>
                <div className="flex justify-between text-[13px]"><dt className="font-normal text-muted">환경 버전</dt><dd className="m-0 font-semibold">{selected.envVersion}</dd></div>
                <div className="flex justify-between text-[13px]"><dt className="font-normal text-muted"># 시드</dt><dd className="m-0 font-semibold">{selected.seed}</dd></div>
                <div className="flex justify-between text-[13px]"><dt className="font-normal text-muted">생성일</dt><dd className="m-0 font-semibold">{selected.createdAt?.replace("T", " ").slice(0, 16)}</dd></div>
              </dl>

              {selected.description && (
                <>
                  <div className="mt-4 mb-1.5 text-xs text-muted">설명</div>
                  <p className="m-0 text-[12.5px] leading-[1.6] text-text">{selected.description}</p>
                </>
              )}

              <div className="mt-[18px] flex gap-2">
                <button className="btn-ghost flex-1 justify-center" onClick={() => navigate(`/runs/${selected.id}`)}>
                  <BarChart3 size={14} /> 결과 상세 보기
                </button>
                <button className="btn-primary flex-1 justify-center" onClick={() => navigate("/replay")}>
                  <Play size={14} /> 리플레이 실행
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </Layout>
  );
}

function LabeledInput({ label, value, onChange, type = "text", required }) {
  return (
    <label className="text-[12.5px] text-muted">
      {label}
      <input
        className="mt-1 block w-full rounded-lg border border-border bg-elevated-2 px-3 py-2 text-[13px] text-text outline-none"
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
      />
    </label>
  );
}

function LabeledSelect({ label, value, onChange, options }) {
  return (
    <label className="text-[12.5px] text-muted">
      {label}
      <select
        className="mt-1 block w-full rounded-lg border border-border bg-elevated-2 px-3 py-2 text-[13px] text-text outline-none"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((o) => (
          <option key={o} value={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}
