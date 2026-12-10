import { Bell, ChevronDown, LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Tailwind: className은 전부 Tailwind 유틸리티 클래스 (별도 .css 파일 없음).
export default function Topbar({ crumbs = [] }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  return (
    <header className="flex items-center justify-between border-b border-border px-7 py-4">
      <div className="text-[13px] text-muted">
        {crumbs.map((c, i) => (
          <span key={i} className={i === crumbs.length - 1 ? "text-text" : ""}>
            {i > 0 && <span className="mx-1.5">›</span>}
            {c}
          </span>
        ))}
      </div>

      <div className="flex items-center gap-2.5">
        <button className="inline-flex cursor-pointer items-center gap-[7px] rounded-full border border-border bg-elevated-2 px-[13px] py-[7px] text-[12.5px] text-text">
          <span className="inline-block h-[7px] w-[7px] rounded-full bg-success" />
          실시간 갱신 10초)
          <ChevronDown size={14} />
        </button>
        <button className="flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-full border border-border bg-elevated-2 text-text">
          <Bell size={16} />
        </button>
        {user && (
          <span className="text-[12.5px] text-muted">{user.email}</span>
        )}
        <button className="flex cursor-pointer items-center gap-1 border-none bg-transparent text-text">
          <span className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-accent text-[13px] font-bold text-white">
            {user?.email?.[0]?.toUpperCase() || "G"}
          </span>
          <ChevronDown size={14} />
        </button>
        <button
          className="flex cursor-pointer items-center gap-1 rounded-full border border-border bg-elevated-2 px-3 py-[7px] text-[12.5px] text-text"
          onClick={handleLogout}
        >
          <LogOut size={14} /> 로그아웃
        </button>
      </div>
    </header>
  );
}
