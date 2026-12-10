const TONE_CLASSES = {
  TRAIN: "bg-accent/10 text-accent-strong",
  EVAL: "bg-blue-500/15 text-info",
  PPO: "bg-slate-500/20 text-text",
  FIXED: "bg-slate-500/20 text-text",
  GENERATED: "bg-slate-500/20 text-muted",
  SAMPLE: "bg-warning/10 text-warning",
  COMPLETED: "bg-success/10 text-success",
  RUNNING: "bg-blue-500/15 text-info",
  ARCHIVED: "bg-slate-500/20 text-muted",
  FAILED: "bg-danger/10 text-danger",
};

const DEFAULT_TONE = "bg-slate-500/20 text-muted";

const LABELS = {
  COMPLETED: "✓ Completed",
  RUNNING: "○ Running",
  ARCHIVED: "Archived",
  FAILED: "✕ Failed",
};

// Tailwind: className은 전부 Tailwind 유틸리티. bg-*, text-* 등은 index.css의 @theme 색상 토큰을 참조함.
export default function Badge({ kind, children }) {
  const tone = TONE_CLASSES[kind] || DEFAULT_TONE;
  return (
    <span className={`inline-flex items-center rounded-[5px] px-2 py-[3px] text-[11.5px] font-bold tracking-[0.2px] ${tone}`}>
      {LABELS[kind] || children || kind}
    </span>
  );
}
