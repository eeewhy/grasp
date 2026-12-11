import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Plus, Play, BarChart3, Archive, ArchiveRestore, Info, FlaskConical, X, Download, ChevronLeft, ChevronRight } from "lucide-react";
import Layout from "../components/Layout";
import Badge from "../components/Badge";
import { listRunsPage, createRun, setRunArchived, getRunSummary, runsCsvUrl } from "../api/runs";
import { listModels } from "../api/models";
import { ApiError } from "../api/client";
import { useI18n } from "../i18n";

const PAGE_SIZE = 10;

// 백엔드(RunCreateRequest)가 받는 필드 전부. codeVersion·modelId·config는
// 재현성과 계보(모델↔실험)를 위해 기록하는 값이고, 비워 두면 보내지 않는다.
const EMPTY_FORM = {
  name: "",
  kind: "EVAL",
  method: "PPO",
  seed: 0,
  evalSet: "",
  initialPose: "",
  envVersion: "",
  codeVersion: "",
  modelId: "",
  config: "",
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
  const [showArchived, setShowArchived] = useState(false);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  // 입력할 때마다 요청하지 않도록 조금 기다렸다가(디바운스) 서버에 검색어를 보낸다.
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [summary, setSummary] = useState(null);
  const { t, lang } = useI18n();

  const [showForm, setShowForm] = useState(false);
  const [models, setModels] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const navigate = useNavigate();

  async function reload() {
    setLoading(true);
    setError("");
    try {
      const { items, total: count } = await listRunsPage({
        archived: showArchived,
        kind: kindFilter || undefined,
        name: searchTerm || undefined,
        page,
        size: PAGE_SIZE,
      });
      setRuns(items);
      setTotal(count);
      if (items.length > 0 && !items.some((r) => r.id === selectedId)) {
        setSelectedId(items[0].id);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("runs.loadError"));
    } finally {
      setLoading(false);
    }
  }

  // 필터·검색어가 바뀌면 첫 페이지로 돌아간다 (3페이지에서 검색하면 결과가 안 보이는 문제 방지).
  useEffect(() => {
    setPage(0);
    setSelectedId(null);
  }, [kindFilter, showArchived, searchTerm]);

  useEffect(() => {
    reload();
    // 필터·검색어·페이지가 바뀌면 서버에 다시 요청한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kindFilter, showArchived, searchTerm, page]);

  // 실험에 연결할 수 있는 모델 목록 (등록 폼의 선택 상자)
  useEffect(() => {
    listModels()
      .then(setModels)
      .catch(() => setModels([]));   // 모델을 못 불러와도 실험 등록은 가능해야 한다
  }, []);

  // 검색 입력 디바운스 (300ms)
  useEffect(() => {
    const timer = window.setTimeout(() => setSearchTerm(query.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!selectedId) {
      setSummary(null);
      return;
    }
    getRunSummary(selectedId)
      .then(setSummary)
      .catch(() => {
        setSummary(null);
        setError(t("runs.summaryError"));
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  // 검색·페이징을 서버가 하므로 화면은 받은 목록을 그대로 보여준다.
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const selected = runs.find((r) => r.id === selectedId);

  async function handleCreate(e) {
    e.preventDefault();
    setFormError("");

    // 파라미터는 JSON 객체로 보내야 한다. 형식이 틀리면 요청 전에 알려준다.
    let config;
    if (form.config.trim()) {
      try {
        config = JSON.parse(form.config);
      } catch {
        setFormError(t("runs.form.configInvalid"));
        return;
      }
      if (config === null || typeof config !== "object" || Array.isArray(config)) {
        setFormError(t("runs.form.configNotObject"));
        return;
      }
    }

    setSubmitting(true);
    try {
      const created = await createRun({
        ...form,
        seed: Number(form.seed),
        codeVersion: form.codeVersion.trim() || undefined,
        modelId: form.modelId ? Number(form.modelId) : undefined,
        config,
      });
      setShowForm(false);
      setForm(EMPTY_FORM);
      await reload();
      setSelectedId(created.id);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : t("runs.form.error"));
    } finally {
      setSubmitting(false);
    }
  }

  // 보관은 삭제가 아니라 숨김이다. 같은 엔드포인트로 복원도 한다.
  async function handleArchiveChange(runId, archived) {
    const confirmKey = archived ? "runs.archiveConfirm" : "runs.restoreConfirm";
    if (!window.confirm(t(confirmKey))) return;
    setError("");
    try {
      await setRunArchived(runId, archived);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t(archived ? "runs.archiveError" : "runs.restoreError"));
    }
  }

  return (
    <Layout crumbs={[t("dash.crumb.overview"), t("nav.runs")]}>
      <div className="mb-4 flex items-start justify-between">
        <div>
          <h1 className="page-title">{t("runs.title")}</h1>
          <p className="page-subtitle">{t("runs.subtitle")}</p>
        </div>
        <button className="btn-primary" onClick={() => setShowForm((v) => !v)}>
          {showForm ? <X size={16} /> : <Plus size={16} />} {showForm ? t("runs.cancel") : t("runs.create")}
        </button>
      </div>

      {showForm && (
        <form className="card mb-4" onSubmit={handleCreate}>
          <div className="card-title-group mb-3">
            <FlaskConical size={15} />
            <span className="card-title">{t("runs.form.title")}</span>
          </div>
          <div className="grid grid-cols-3 gap-3 max-[860px]:grid-cols-1">
            <LabeledInput label={t("runs.form.name")} required value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
            <LabeledSelect label={t("runs.form.kind")} value={form.kind} onChange={(v) => setForm({ ...form, kind: v })} options={["TRAIN", "EVAL"]} />
            <LabeledSelect label={t("runs.form.method")} value={form.method} onChange={(v) => setForm({ ...form, method: v })} options={["PPO", "FIXED"]} />
            <LabeledInput label={t("runs.form.seed")} type="number" value={form.seed} onChange={(v) => setForm({ ...form, seed: v })} />
            <LabeledInput label={t("runs.form.evalSet")} required value={form.evalSet} onChange={(v) => setForm({ ...form, evalSet: v })} />
            <LabeledInput label={t("runs.form.initialPose")} required value={form.initialPose} onChange={(v) => setForm({ ...form, initialPose: v })} />
            <LabeledInput label={t("runs.form.envVersion")} required value={form.envVersion} onChange={(v) => setForm({ ...form, envVersion: v })} />
            <LabeledInput label={t("runs.form.codeVersion")} value={form.codeVersion} onChange={(v) => setForm({ ...form, codeVersion: v })} placeholder="예: 49d7591" />
            <label className="text-[12.5px] text-muted">
              {t("runs.form.model")}
              <select
                className="mt-1 block w-full rounded-lg border border-border bg-elevated-2 px-3 py-2 text-[13px] text-text outline-none"
                value={form.modelId}
                onChange={(e) => setForm({ ...form, modelId: e.target.value })}
              >
                <option value="">{t("models.none")}</option>
                {models.map((m) => (
                  <option key={m.id} value={m.id}>{m.originalName}{m.version ? ` (${m.version})` : ""}</option>
                ))}
              </select>
            </label>
            <LabeledInput label={t("runs.form.description")} value={form.description} onChange={(v) => setForm({ ...form, description: v })} />
            <label className="col-span-3 text-[12.5px] text-muted max-[860px]:col-span-1">
              {t("runs.form.config")}
              <textarea
                className="mt-1 block w-full rounded-lg border border-border bg-elevated-2 px-3 py-2 font-mono text-[12.5px] text-text outline-none"
                rows={3}
                value={form.config}
                onChange={(e) => setForm({ ...form, config: e.target.value })}
                placeholder={'{"fixedTimestep": 0.02, "liftM": 0.025}'}
              />
              <span className="mt-1 block text-[11.5px] text-faint">{t("runs.form.configHint")}</span>
            </label>
          </div>
          {formError && <div className="mt-2 text-xs text-danger">{formError}</div>}
          <button type="submit" className="btn-primary mt-4" disabled={submitting}>
            {submitting ? t("runs.form.submitting") : t("runs.form.submit")}
          </button>
        </form>
      )}

      <div className="mb-4 flex flex-wrap gap-2.5">
        <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-lg border border-border bg-elevated px-3 py-2 text-muted">
          <Search size={14} />
          <input
            className="flex-1 border-none bg-transparent text-[13px] text-text outline-none"
            placeholder={t("runs.search")}
            aria-label={t("runs.search")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select
          className="rounded-lg border border-border bg-elevated px-2.5 py-2 text-[12.5px] text-muted"
          value={kindFilter}
          aria-label={t("runs.form.kind")}
          onChange={(e) => setKindFilter(e.target.value)}
        >
          <option value="">{t("runs.kindAll")}</option>
          <option value="TRAIN">TRAIN</option>
          <option value="EVAL">EVAL</option>
        </select>
        <label className="flex items-center gap-2 rounded-lg border border-border bg-elevated px-3 py-2 text-[12.5px] text-muted">
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          <span>{t("runs.showArchived")}</span>
        </label>
        {/* CSV는 서버가 만들어 바로 내려주므로 링크로 받는다 (세션 쿠키가 같이 간다) */}
        <a className="icon-btn" href={runsCsvUrl({ archived: showArchived, lang })}>
          <Download size={14} /> {t("export.csv")}
        </a>
      </div>

      {error && <div className="empty-note mb-4"><Info size={14} />{error}</div>}

      <div className="grid grid-cols-[2.3fr_1fr] items-start gap-[18px] max-[1200px]:grid-cols-1">
        <div className="card">
          <div className="card-header">
            <div className="card-title-group">
              <FlaskConical size={15} />
              <span className="card-title">
                {t(showArchived ? "runs.archivedListTitle" : "runs.listTitle", { count: total })}
              </span>
            </div>
          </div>

          {loading ? (
            <div className="empty-note"><Info size={14} />{t("common.loading")}</div>
          ) : runs.length === 0 ? (
            <div className="empty-note"><Info size={14} />{t(showArchived ? "runs.archivedEmpty" : "runs.empty")}</div>
          ) : (
            <div className="scroll-x">
              <table>
                <thead>
                  <tr>
                    <th>{t("table.name")}</th>
                    <th>{t("table.kind")}</th>
                    <th>{t("table.method")}</th>
                    <th>{t("table.seed")}</th>
                    <th>{t("table.evalSet")}</th>
                    <th>{t("table.envVersion")}</th>
                    <th>{t("table.status")}</th>
                    <th>{t("table.createdAt")}</th>
                    <th>{t("table.actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {runs.map((r) => (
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
                          <button
                            className="icon-btn-plain"
                            title={t("runs.detail")}
                            aria-label={t("runs.detail")}
                            onClick={(e) => { e.stopPropagation(); navigate(`/runs/${r.id}`); }}
                          >
                            <BarChart3 size={14} />
                          </button>
                          <button
                            className="icon-btn-plain"
                            title={t(showArchived ? "runs.restore" : "runs.archive")}
                            aria-label={t(showArchived ? "runs.restore" : "runs.archive")}
                            onClick={(e) => { e.stopPropagation(); handleArchiveChange(r.id, !showArchived); }}
                          >
                            {showArchived ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {totalPages > 1 && (
            <nav className="mt-3 flex items-center justify-center gap-2 text-[12.5px]" aria-label={t("page.label")}>
              <button
                className="icon-btn"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0}
                aria-label={t("page.prev")}
              >
                <ChevronLeft size={14} />
              </button>
              <span className="text-muted">{t("page.of", { page: page + 1, total: totalPages })}</span>
              <button
                className="icon-btn"
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                disabled={page >= totalPages - 1}
                aria-label={t("page.next")}
              >
                <ChevronRight size={14} />
              </button>
            </nav>
          )}

          <div className="empty-note mt-3">
            <Info size={14} />
            {t("runs.sampleNote")}
          </div>
        </div>

        <div className="card sticky top-[18px]">
          <div className="card-title-group mb-3.5">
            <Info size={14} />
            <span className="card-title">{t("runs.summary.title")}</span>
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
                    {selected.kind === "EVAL" ? t("runs.kind.EVAL") : t("runs.kind.TRAIN")} · {selected.method}
                  </div>
                </div>
                <Badge kind={selected.status} />
              </div>

              <dl className="flex flex-col gap-2">
                <div className="flex justify-between text-[13px]"><dt className="font-normal text-muted">{t("table.successRate")}</dt><dd className="m-0 font-semibold">{summary ? `${(summary.successRate * 100).toFixed(1)}%` : "—"}</dd></div>
                <div className="flex justify-between text-[13px]"><dt className="font-normal text-muted">{t("table.evalSet")}</dt><dd className="m-0 font-semibold">{selected.evalSet}</dd></div>
                <div className="flex justify-between text-[13px]"><dt className="font-normal text-muted">{t("table.envVersion")}</dt><dd className="m-0 font-semibold">{selected.envVersion}</dd></div>
                <div className="flex justify-between text-[13px]"><dt className="font-normal text-muted">{t("runs.summary.seed")}</dt><dd className="m-0 font-semibold">{selected.seed}</dd></div>
                <div className="flex justify-between text-[13px]"><dt className="font-normal text-muted">{t("table.createdAt")}</dt><dd className="m-0 font-semibold">{selected.createdAt?.replace("T", " ").slice(0, 16)}</dd></div>
              </dl>

              {selected.description && (
                <>
                  <div className="mt-4 mb-1.5 text-xs text-muted">{t("runs.form.description")}</div>
                  <p className="m-0 text-[12.5px] leading-[1.6] text-text">{selected.description}</p>
                </>
              )}

              <div className="mt-[18px] flex gap-2">
                <button className="btn-ghost flex-1 justify-center" onClick={() => navigate(`/runs/${selected.id}`)}>
                  <BarChart3 size={14} /> {t("runs.detail")}
                </button>
                <button className="btn-primary flex-1 justify-center" onClick={() => navigate("/replay")}>
                  <Play size={14} /> {t("runs.replay")}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </Layout>
  );
}

function LabeledInput({ label, value, onChange, type = "text", required, placeholder }) {
  return (
    <label className="text-[12.5px] text-muted">
      {label}
      <input
        className="mt-1 block w-full rounded-lg border border-border bg-elevated-2 px-3 py-2 text-[13px] text-text outline-none"
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        placeholder={placeholder}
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
