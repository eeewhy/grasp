import { ArrowUp } from "lucide-react";

const TONE_CLASSES = {
  accent: "bg-accent/10 text-accent-strong",
  success: "bg-success/10 text-success",
  info: "bg-info/10 text-info",
  warning: "bg-warning/10 text-warning",
};

// Tailwind: className은 전부 Tailwind 유틸리티 클래스 (별도 .css 파일 없음).
export default function StatCard({ icon: Icon, label, value, delta, tone = "accent" }) {
  return (
    <div className="flex min-w-[200px] flex-1 items-start gap-3.5 rounded-card border border-border bg-elevated px-5 py-[18px] shadow-card">
      <div className={`flex h-[38px] w-[38px] flex-shrink-0 items-center justify-center rounded-[9px] ${TONE_CLASSES[tone]}`}>
        <Icon size={18} />
      </div>
      <div>
        <div className="mb-1.5 text-[13px] text-muted">{label}</div>
        <div className="text-2xl font-bold">{value}</div>
        {delta && (
          <div className="mt-1 flex items-center gap-[3px] text-xs text-success">
            <ArrowUp size={11} />
            {delta}
          </div>
        )}
      </div>
    </div>
  );
}
