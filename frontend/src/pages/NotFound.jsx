import { Link, useLocation } from "react-router-dom";
import { Compass, LayoutDashboard, LogIn } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../i18n";

// 없는 주소(/#/asdf 등)로 들어왔을 때 보여주는 화면.
// 로그인 상태면 대시보드로, 비회원이면 로그인으로 안내한다.
export default function NotFound() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const { t } = useI18n();

  return (
    <div className="flex min-h-screen items-center justify-center px-6 py-10">
      <div className="card w-full max-w-[520px] text-center">
        <div className="mx-auto mb-4 flex h-[46px] w-[46px] items-center justify-center rounded-xl bg-accent/10 text-accent-strong">
          <Compass size={22} />
        </div>
        <div className="text-[13px] font-bold tracking-[1px] text-muted">404</div>
        <h1 className="mt-1.5 text-xl font-bold">{t("notFound.title")}</h1>
        <p className="card-sub mt-2">{t("notFound.desc")}</p>
        <code className="mt-3 inline-block rounded-lg border border-border bg-elevated-2 px-3 py-1.5 text-[12.5px] text-muted">
          {pathname}
        </code>
        <div className="mt-5 flex justify-center">
          {user ? (
            <Link to="/dashboard" className="btn-primary">
              <LayoutDashboard size={14} /> {t("notFound.home")}
            </Link>
          ) : (
            <Link to="/login" className="btn-primary">
              <LogIn size={14} /> {t("notFound.login")}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
