import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { I18nProvider } from "./i18n";
import ErrorBoundary from "./components/ErrorBoundary";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import RunList from "./pages/RunList";
import RunDetail from "./pages/RunDetail";
import Comparison from "./pages/Comparison";
import Replay from "./pages/Replay";
import ModelVault from "./pages/ModelVault";
import Admin from "./pages/Admin";
import NotFound from "./pages/NotFound";

// 비회원이 /dashboard 같은 보호된 주소로 들어오면 /login으로 돌려보내는 라우트 가드.
// useAuth()가 세션 확인(/api/auth/me)을 끝낼 때까지는 아무것도 렌더링하지 않는다.
function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

// 운영자 전용 화면. 일반 회원이 주소를 직접 쳐도 대시보드로 돌려보낸다.
// 화면을 가리는 것뿐이고, 실제 차단은 서버의 /api/admin/** 권한 규칙이 한다.
function RequireAdmin({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "ADMIN") return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  return (
    <I18nProvider>
      <ErrorBoundary>
        <HashRouter>
          <AuthProvider>
            <Routes>
              <Route path="/" element={<Navigate to="/login" replace />} />
              <Route path="/login" element={<Login />} />
              <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
              <Route path="/runs" element={<RequireAuth><RunList /></RequireAuth>} />
              <Route path="/runs/:id" element={<RequireAuth><RunDetail /></RequireAuth>} />
              <Route path="/compare" element={<RequireAuth><Comparison /></RequireAuth>} />
              <Route path="/replay" element={<RequireAuth><Replay /></RequireAuth>} />
              <Route path="/models" element={<RequireAuth><ModelVault /></RequireAuth>} />
              <Route path="/admin" element={<RequireAdmin><Admin /></RequireAdmin>} />
              {/* 위 어디에도 안 맞는 주소는 404 화면으로 (빈 화면 방지) */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </AuthProvider>
        </HashRouter>
      </ErrorBoundary>
    </I18nProvider>
  );
}
