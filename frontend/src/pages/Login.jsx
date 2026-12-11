import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Mail, Lock, Eye, EyeOff, Bot, FlaskConical, Scale, PlayCircle, Box, Info, User } from "lucide-react";
import Layout from "../components/Layout";
import { useAuth } from "../context/AuthContext";
import { signup } from "../api/auth";
import { ApiError } from "../api/client";
import { useI18n } from "../i18n";

const FEATURES = [
  { icon: FlaskConical, key: "runs" },
  { icon: Scale, key: "compare" },
  { icon: PlayCircle, key: "replay" },
  { icon: Box, key: "models" },
];

// Tailwind: className은 전부 Tailwind 유틸리티. "card", "btn-primary" 같은 단어형 클래스는
// 순수 CSS가 아니라 src/index.css의 @layer components에서 @apply로 정의한 Tailwind 조합임.
export default function Login() {
  const [tab, setTab] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const { login } = useAuth();
  const { t } = useI18n();

  const [signupName, setSignupName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupPasswordConfirm, setSignupPasswordConfirm] = useState("");

  async function handleLogin(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(email, password);
      navigate("/dashboard");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("login.failed"));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignup(e) {
    e.preventDefault();
    setError("");
    // 서버도 passwordConfirm을 검증하지만(PASSWORD_MISMATCH), 왕복 없이 먼저 알려준다.
    if (signupPassword !== signupPasswordConfirm) {
      setError(t("signup.mismatch"));
      return;
    }
    setSubmitting(true);
    try {
      await signup({
        email: signupEmail,
        password: signupPassword,
        passwordConfirm: signupPasswordConfirm,
        nickname: signupName,
      });
      await login(signupEmail, signupPassword);
      navigate("/dashboard");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("signup.failed"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Layout crumbs={[t("login.crumb.login"), t("login.crumb.signup")]}>
      <h1 className="page-title">{t("login.title")}</h1>
      <p className="page-subtitle">{t("login.subtitle")}</p>

      <div className="grid items-stretch gap-[18px] grid-cols-[1.1fr_1.3fr_1fr] max-[1200px]:grid-cols-1">
        <div className="relative flex min-h-[420px] items-center justify-center overflow-hidden rounded-card border border-border bg-[linear-gradient(160deg,#1a1030,#0a0a14_70%)] max-[1200px]:min-h-[220px]">
          <div className="absolute h-[280px] w-[280px] rounded-full bg-[radial-gradient(circle,rgba(139,92,246,0.35),transparent_70%)]" />
          <Bot size={120} strokeWidth={0.8} className="relative text-accent-strong opacity-85" />
        </div>

        <div className="card flex flex-col">
          <div className="mb-[18px] flex rounded-lg bg-elevated-2 p-1">
            <button
              className={
                "flex-1 cursor-pointer rounded-md border-none bg-transparent py-[9px] text-[13.5px] font-semibold " +
                (tab === "login" ? "bg-accent text-white" : "text-muted")
              }
              onClick={() => { setTab("login"); setError(""); }}
            >
              {t("login.tab.login")}
            </button>
            <button
              className={
                "flex-1 cursor-pointer rounded-md border-none bg-transparent py-[9px] text-[13.5px] font-semibold " +
                (tab === "signup" ? "bg-accent text-white" : "text-muted")
              }
              onClick={() => { setTab("signup"); setError(""); }}
            >
              {t("login.tab.signup")}
            </button>
          </div>

          <div className="mb-[18px] text-center">
            <div className="mx-auto mb-2.5 flex h-[34px] w-[34px] items-center justify-center rounded-[9px] bg-gradient-to-br from-accent to-[#5b3fd6] text-white">
              <FlaskConical size={18} />
            </div>
            <div className="text-lg font-bold">{t("common.appName")}</div>
            <div className="text-xs text-muted">{t("common.brandSub")}</div>
          </div>

          {tab === "login" ? (
            <form onSubmit={handleLogin}>
              <label className="mt-3 mb-1.5 block text-[12.5px] text-muted">{t("login.email")}</label>
              <div className="flex items-center gap-2 rounded-lg border border-border bg-elevated-2 px-3 py-2.5 text-muted">
                <Mail size={15} />
                <input
                  className="flex-1 border-none bg-transparent text-[13.5px] text-text outline-none"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  type="email"
                  placeholder="user@grasplab.ai"
                  required
                />
              </div>

              <label className="mt-3 mb-1.5 block text-[12.5px] text-muted">{t("login.password")}</label>
              <div
                className={
                  "flex items-center gap-2 rounded-lg border bg-elevated-2 px-3 py-2.5 text-muted " +
                  (error ? "border-danger" : "border-border")
                }
              >
                <Lock size={15} />
                <input
                  className="flex-1 border-none bg-transparent text-[13.5px] text-text outline-none"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  type={showPw ? "text" : "password"}
                  placeholder={t("login.passwordPlaceholder")}
                  required
                />
                <button type="button" className="flex cursor-pointer border-none bg-transparent text-muted" onClick={() => setShowPw((v) => !v)}>
                  {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              {error && <div className="mt-1.5 text-xs text-danger">{error}</div>}

              <button type="submit" className="btn-primary mt-4 w-full justify-center" disabled={submitting}>
                {submitting ? t("login.submitting") : t("login.submit")}
              </button>
              <button type="button" className="btn-ghost mt-2.5 w-full" onClick={() => { setTab("signup"); setError(""); }}>
                {t("login.toSignup")}
              </button>

              <div className="mt-[18px] flex items-center justify-center gap-1.5 text-xs text-muted">
                <Info size={13} /> {t("login.guestNote")}
              </div>
            </form>
          ) : (
            <form onSubmit={handleSignup}>
              <label className="mt-3 mb-1.5 block text-[12.5px] text-muted">{t("signup.nickname")}</label>
              <div className="flex items-center gap-2 rounded-lg border border-border bg-elevated-2 px-3 py-2.5 text-muted">
                <User size={15} />
                <input
                  className="flex-1 border-none bg-transparent text-[13.5px] text-text outline-none"
                  value={signupName}
                  onChange={(e) => setSignupName(e.target.value)}
                  placeholder={t("signup.nicknamePlaceholder")}
                  required
                />
              </div>
              <label className="mt-3 mb-1.5 block text-[12.5px] text-muted">{t("login.email")}</label>
              <div className="flex items-center gap-2 rounded-lg border border-border bg-elevated-2 px-3 py-2.5 text-muted">
                <Mail size={15} />
                <input
                  className="flex-1 border-none bg-transparent text-[13.5px] text-text outline-none"
                  type="email"
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  placeholder="user@grasplab.ai"
                  required
                />
              </div>
              <label className="mt-3 mb-1.5 block text-[12.5px] text-muted">{t("login.password")}</label>
              <div className="flex items-center gap-2 rounded-lg border border-border bg-elevated-2 px-3 py-2.5 text-muted">
                <Lock size={15} />
                <input
                  className="flex-1 border-none bg-transparent text-[13.5px] text-text outline-none"
                  type="password"
                  value={signupPassword}
                  onChange={(e) => setSignupPassword(e.target.value)}
                  placeholder={t("signup.passwordPlaceholder")}
                  required
                  minLength={8}
                />
              </div>
              <label className="mt-3 mb-1.5 block text-[12.5px] text-muted">{t("signup.passwordConfirm")}</label>
              <div
                className={
                  "flex items-center gap-2 rounded-lg border bg-elevated-2 px-3 py-2.5 text-muted " +
                  (signupPasswordConfirm && signupPassword !== signupPasswordConfirm ? "border-danger" : "border-border")
                }
              >
                <Lock size={15} />
                <input
                  className="flex-1 border-none bg-transparent text-[13.5px] text-text outline-none"
                  type="password"
                  value={signupPasswordConfirm}
                  onChange={(e) => setSignupPasswordConfirm(e.target.value)}
                  placeholder={t("signup.passwordConfirmPlaceholder")}
                  required
                  minLength={8}
                />
              </div>
              {error && <div className="mt-1.5 text-xs text-danger">{error}</div>}
              <button type="submit" className="btn-primary mt-4 w-full justify-center" disabled={submitting}>
                {submitting ? t("signup.submitting") : t("signup.submit")}
              </button>
            </form>
          )}
        </div>

        <div className="card flex flex-col">
          <div className="mb-1 text-[15px] font-bold">{t("login.features.title")}</div>
          <p className="card-sub">{t("login.features.sub")}</p>
          <ul className="mt-4 flex flex-col gap-3 list-none p-0">
            {FEATURES.map((f) => (
              <li key={f.key} className="flex items-start gap-3 rounded-lg border border-border bg-elevated-2 p-3">
                <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent-strong">
                  <f.icon size={17} />
                </div>
                <div>
                  <div className="text-[13px] font-semibold">{t(`login.feature.${f.key}.title`)}</div>
                  <div className="mt-0.5 text-xs text-muted">{t(`login.feature.${f.key}.desc`)}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Layout>
  );
}
