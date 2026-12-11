import { LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { LANGS, useI18n } from "../i18n";

// 동작하지 않는 장식용 컨트롤(알림 벨, 아바타 드롭다운, 고정 문구였던 "실시간 갱신")은 두지 않는다.
// 자동 갱신은 실제로 폴링하는 대시보드 화면에서 직접 켜고 끈다.
// Tailwind: className은 전부 Tailwind 유틸리티 클래스 (별도 .css 파일 없음).
export default function Topbar({ crumbs = [] }) {
  const { user, logout } = useAuth();
  const { t, lang, setLang } = useI18n();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  return (
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-7 py-4 max-[700px]:px-4">
      <div className="text-[13px] text-muted">
        {crumbs.map((c, i) => (
          <span key={i} className={i === crumbs.length - 1 ? "text-text" : ""}>
            {i > 0 && <span className="mx-1.5">›</span>}
            {c}
          </span>
        ))}
      </div>

      <div className="flex items-center gap-2.5">
        {/* 다국어 전환: 화면 문구와 API 응답(Accept-Language) 언어를 같이 바꾼다. */}
        <div
          className="flex items-center gap-0.5 rounded-full border border-border bg-elevated-2 p-0.5"
          role="group"
          aria-label={t("common.language")}
        >
          {LANGS.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => setLang(l.code)}
              aria-pressed={lang === l.code}
              title={l.label}
              className={
                "cursor-pointer rounded-full border-none px-2.5 py-[5px] text-[11.5px] font-bold " +
                (lang === l.code ? "bg-accent text-white" : "bg-transparent text-muted")
              }
            >
              {l.short}
            </button>
          ))}
        </div>

        {user && (
          <div className="flex items-center gap-2">
            <span
              className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-accent text-[13px] font-bold text-white"
              aria-hidden="true"
            >
              {user.email?.[0]?.toUpperCase() || "G"}
            </span>
            <span className="text-[12.5px] text-muted max-[700px]:hidden">{user.nickname || user.email}</span>
          </div>
        )}
        <button
          className="flex cursor-pointer items-center gap-1 rounded-full border border-border bg-elevated-2 px-3 py-[7px] text-[12.5px] text-text"
          onClick={handleLogout}
        >
          <LogOut size={14} /> {t("top.logout")}
        </button>
      </div>
    </header>
  );
}
