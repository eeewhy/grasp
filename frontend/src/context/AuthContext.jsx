import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { fetchMe, login as apiLogin, logout as apiLogout } from "../api/auth";

const AuthContext = createContext(null);

// 앱 전체를 감싸서 "현재 로그인한 사용자가 누구인지"를 들고 있는다.
// 새로고침해도 로그인이 유지되도록, 처음 마운트될 때 /api/auth/me로 세션을 확인한다.
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMe()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email, password) => {
    await apiLogin(email, password);
    const me = await fetchMe();
    setUser(me);
    return me;
  }, []);

  const logout = useCallback(async () => {
    await apiLogout();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth는 AuthProvider 안에서만 사용할 수 있습니다.");
  return ctx;
}
