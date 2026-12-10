import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import RunList from "./pages/RunList";
import RunDetail from "./pages/RunDetail";
import Comparison from "./pages/Comparison";
import Replay from "./pages/Replay";
import ModelVault from "./pages/ModelVault";
import Devices from "./pages/Devices";

// 비회원이 /dashboard 같은 보호된 주소로 들어오면 /login으로 돌려보내는 라우트 가드.
// useAuth()가 세션 확인(/api/auth/me)을 끝낼 때까지는 아무것도 렌더링하지 않는다.
function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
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
          <Route path="/devices" element={<RequireAuth><Devices /></RequireAuth>} />
        </Routes>
      </AuthProvider>
    </HashRouter>
  );
}
