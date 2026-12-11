import { NavLink } from "react-router-dom";
import { Activity, LayoutDashboard, FlaskConical, Scale, PlayCircle, Box, Cable, Scissors, ShieldCheck } from "lucide-react";
import { useI18n } from "../i18n";
import { useAuth } from "../context/AuthContext";

const GRAFANA_DASHBOARD_URL = import.meta.env.VITE_GRAFANA_DASHBOARD_URL?.trim()
  || "http://127.0.0.1:3000/d/grasplab-server/grasplab-server";
// 비교 영상 편집기(tools/video-editor). 제출 패키지의 Start-GraspLab.cmd가 웹과 함께 띄운다.
const VIDEO_EDITOR_URL = import.meta.env.VITE_VIDEO_EDITOR_URL?.trim() || "http://127.0.0.1:18124/";
const NAV_ITEM_CLASS = "flex items-center gap-2.5 rounded-lg px-3 py-[9px] text-[13.5px] font-medium max-[860px]:justify-center max-[860px]:px-0";
const INACTIVE_NAV_ITEM_CLASS = "text-muted hover:bg-elevated-2 hover:text-text";

const NAV_ITEMS = [
  { to: "/dashboard", labelKey: "nav.dashboard", icon: LayoutDashboard },
  { to: "/runs", labelKey: "nav.runs", icon: FlaskConical },
  { to: "/compare", labelKey: "nav.compare", icon: Scale },
  { to: "/replay", labelKey: "nav.replay", icon: PlayCircle },
  { to: "/models", labelKey: "nav.models", icon: Box },
];

// 운영자(ADMIN)에게만 보이는 항목
const ADMIN_ITEMS = [
  { to: "/admin", labelKey: "nav.admin", icon: ShieldCheck },
];

// 새 탭으로 여는 외부 도구들 (웹앱 라우트가 아니라 별도 서버).
const EXTERNAL_ITEMS = [
  { href: VIDEO_EDITOR_URL, labelKey: "nav.editor", ariaKey: "nav.editorAria", icon: Scissors },
  { href: GRAFANA_DASHBOARD_URL, labelKey: "nav.monitoring", ariaKey: "nav.monitoringAria", icon: Activity },
];

// Tailwind: className은 전부 Tailwind 유틸리티 클래스 (별도 .css 파일 없음).
export default function Sidebar() {
  const { t } = useI18n();
  const { user } = useAuth();
  const navItems = user?.role === "ADMIN" ? [...NAV_ITEMS, ...ADMIN_ITEMS] : NAV_ITEMS;

  return (
    <aside className="sticky top-0 flex h-screen w-60 flex-shrink-0 flex-col border-r border-border bg-elevated px-[14px] py-[18px] max-[860px]:w-[62px] max-[860px]:px-2">
      <div className="flex items-center gap-2.5 px-2 pt-1.5 pb-5 max-[860px]:justify-center max-[860px]:px-0">
        <div className="flex h-[34px] w-[34px] items-center justify-center rounded-[9px] bg-gradient-to-br from-accent to-[#5b3fd6] text-white">
          <Cable size={18} />
        </div>
        <div className="max-[860px]:hidden">
          <div className="text-[15px] font-bold">{t("common.appName")}</div>
          <div className="text-[10.5px] text-muted">{t("common.brandSub")}</div>
        </div>
      </div>

      <nav className="flex flex-1 flex-col gap-[3px]">
        {navItems.map(({ to, labelKey, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `${NAV_ITEM_CLASS} ${isActive ? "bg-accent text-white" : INACTIVE_NAV_ITEM_CLASS}`
            }
          >
            <Icon size={17} />
            <span className="max-[860px]:hidden">{t(labelKey)}</span>
          </NavLink>
        ))}
        {EXTERNAL_ITEMS.map(({ href, labelKey, ariaKey, icon: Icon }) => (
          <a
            key={href}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t(ariaKey)}
            className={`${NAV_ITEM_CLASS} ${INACTIVE_NAV_ITEM_CLASS}`}
          >
            <Icon size={17} aria-hidden="true" />
            <span className="max-[860px]:hidden">{t(labelKey)}</span>
          </a>
        ))}
      </nav>

      <div className="border-t border-border pt-3 text-xs max-[860px]:hidden">
        <div className="mb-[3px] flex items-center gap-[7px] text-muted">
          <span className="inline-block h-[7px] w-[7px] rounded-full bg-success" />
          {t("common.lab")}
        </div>
        <div className="pl-[15px] text-faint">v1.0.0</div>
      </div>
    </aside>
  );
}
