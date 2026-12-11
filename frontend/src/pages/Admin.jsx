import { useCallback, useEffect, useState } from "react";
import { ShieldCheck, Users, FlaskConical, Layers, Paperclip, Box, HardDrive, Info } from "lucide-react";
import Layout from "../components/Layout";
import StatCard from "../components/StatCard";
import { listUsers, getAdminStats, setUserRole } from "../api/admin";
import { ApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../i18n";

function formatBytes(bytes) {
  if (!bytes) return "0 MB";
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// 운영자 전용 화면. 라우트 가드(RequireAdmin)가 한 번 막고, 서버도 /api/admin/**에서 다시 막는다.
export default function Admin() {
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyUserId, setBusyUserId] = useState(null);
  const { user: me } = useAuth();
  const { t } = useI18n();

  const load = useCallback(async () => {
    setError("");
    try {
      const [userList, statsRes] = await Promise.all([listUsers(), getAdminStats()]);
      setUsers(userList);
      setStats(statsRes);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("admin.loadError"));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleRoleChange(target, role) {
    if (!window.confirm(t(role === "ADMIN" ? "admin.promoteConfirm" : "admin.demoteConfirm", { email: target.email }))) {
      return;
    }
    setError("");
    setBusyUserId(target.id);
    try {
      await setUserRole(target.id, role);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("admin.roleError"));
    } finally {
      setBusyUserId(null);
    }
  }

  return (
    <Layout crumbs={[t("dash.crumb.overview"), t("nav.admin")]}>
      <h1 className="page-title flex items-center gap-2.5">
        <ShieldCheck size={20} color="var(--color-accent-strong)" />
        {t("admin.title")}
      </h1>
      <p className="page-subtitle">{t("admin.subtitle")}</p>

      {error && <div className="empty-note mb-4"><Info size={14} />{error}</div>}

      {stats && (
        <div className="flex flex-wrap gap-4">
          <StatCard icon={Users} label={t("admin.stat.users")} value={stats.userCount} tone="accent" />
          <StatCard icon={FlaskConical} label={t("admin.stat.runs")} value={stats.runCount} tone="info" />
          <StatCard icon={Layers} label={t("admin.stat.episodes")} value={stats.episodeCount} tone="success" />
          <StatCard icon={Paperclip} label={t("admin.stat.attachments")} value={stats.attachmentCount} tone="warning" />
          <StatCard icon={Box} label={t("admin.stat.models")} value={stats.modelCount} tone="accent" />
          <StatCard icon={HardDrive} label={t("admin.stat.storage")} value={formatBytes(stats.attachmentBytes)} tone="info" />
        </div>
      )}

      <div className="card mt-[18px]">
        <div className="card-title-group mb-1">
          <Users size={15} />
          <span className="card-title">{t("admin.users.title")}</span>
        </div>
        <p className="card-sub mb-2.5">{t("admin.users.sub")}</p>

        {loading ? (
          <div className="empty-note"><Info size={14} />{t("common.loading")}</div>
        ) : users.length === 0 ? (
          <div className="empty-note"><Info size={14} />{t("admin.users.empty")}</div>
        ) : (
          <div className="scroll-x">
            <table>
              <thead>
                <tr>
                  <th>{t("admin.col.id")}</th>
                  <th>{t("login.email")}</th>
                  <th>{t("signup.nickname")}</th>
                  <th>{t("admin.col.role")}</th>
                  <th>{t("admin.col.runs")}</th>
                  <th>{t("admin.col.episodes")}</th>
                  <th>{t("table.createdAt")}</th>
                  <th>{t("table.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  // /api/auth/me의 id는 문자열로 오고 관리자 목록은 숫자라서 문자열로 맞춰 비교한다.
                  const isMe = String(u.id) === String(me?.id);
                  const isAdmin = u.role === "ADMIN";
                  return (
                    <tr key={u.id}>
                      <td>{u.id}</td>
                      <td>
                        <span className="font-semibold">{u.email}</span>
                        {isMe && <span className="ml-1.5 text-[11.5px] text-accent-strong">{t("admin.me")}</span>}
                      </td>
                      <td>{u.nickname}</td>
                      <td>
                        <span className={
                          "rounded-[5px] px-2 py-[3px] text-[11.5px] font-bold " +
                          (isAdmin ? "bg-accent/10 text-accent-strong" : "bg-slate-500/20 text-muted")
                        }>
                          {t(`admin.role.${u.role}`)}
                        </span>
                      </td>
                      <td>{u.runCount}</td>
                      <td>{u.episodeCount}</td>
                      <td className="text-muted">{u.createdAt?.replace("T", " ").slice(0, 16)}</td>
                      <td>
                        {/* 자기 자신의 운영자 권한은 서버에서도 막는다 (마지막 운영자가 잠기는 것 방지) */}
                        <button
                          className="icon-btn"
                          disabled={busyUserId === u.id || (isMe && isAdmin)}
                          onClick={() => handleRoleChange(u, isAdmin ? "MEMBER" : "ADMIN")}
                        >
                          {t(isAdmin ? "admin.demote" : "admin.promote")}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="empty-note mt-3">
          <Info size={14} />
          {t("admin.bootstrapNote")}
        </div>
      </div>
    </Layout>
  );
}
