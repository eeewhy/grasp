import { NavLink } from "react-router-dom";
import { LayoutDashboard, FlaskConical, Scale, PlayCircle, Box, Cable } from "lucide-react";

const NAV_ITEMS = [
  { to: "/dashboard", label: "대시보드", icon: LayoutDashboard },
  { to: "/runs", label: "실험 목록", icon: FlaskConical },
  { to: "/compare", label: "실행 비교", icon: Scale },
  { to: "/replay", label: "회차 리플레이", icon: PlayCircle },
  { to: "/models", label: "모델 보관함", icon: Box },
  { to: "/devices", label: "장치 제어 (확장)", icon: Cable },
];

// Tailwind: className은 전부 Tailwind 유틸리티 클래스 (별도 .css 파일 없음).
export default function Sidebar() {
  return (
    <aside className="sticky top-0 flex h-screen w-60 flex-shrink-0 flex-col border-r border-border bg-elevated px-[14px] py-[18px]">
      <div className="flex items-center gap-2.5 px-2 pt-1.5 pb-5">
        <div className="flex h-[34px] w-[34px] items-center justify-center rounded-[9px] bg-gradient-to-br from-accent to-[#5b3fd6] text-white">
          <Cable size={18} />
        </div>
        <div>
          <div className="text-[15px] font-bold">GraspLab</div>
          <div className="text-[10.5px] text-muted">로봇팔 실험 관리 플랫폼</div>
        </div>
      </div>

      <nav className="flex flex-1 flex-col gap-[3px]">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              "flex items-center gap-2.5 rounded-lg px-3 py-[9px] text-[13.5px] font-medium " +
              (isActive ? "bg-accent text-white" : "text-muted hover:bg-elevated-2 hover:text-text")
            }
          >
            <Icon size={17} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-border pt-3 text-xs">
        <div className="mb-[3px] flex items-center gap-[7px] text-muted">
          <span className="inline-block h-[7px] w-[7px] rounded-full bg-success" />
          GraspLab 연구실
        </div>
        <div className="pl-[15px] text-faint">v1.0.0</div>
      </div>
    </aside>
  );
}
