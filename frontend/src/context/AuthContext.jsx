import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, onAuthLost, refreshSession } from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false); // false while we check for an existing session

  // On first load, try to restore the session from the HttpOnly refresh cookie.
  useEffect(() => {
    let alive = true;
    refreshSession().then((data) => {
      if (!alive) return;
      setUser(data?.user ?? null);
      setReady(true);
    });
    const off = onAuthLost(() => setUser(null)); // refresh failed mid-session → log out
    return () => {
      alive = false;
      off();
    };
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await api.login(email, password);
    setUser(data.user);
  }, []);

  const register = useCallback(async (payload) => {
    const data = await api.register(payload);
    setUser(data.user);
  }, []);

  const logout = useCallback(async () => {
    await api.logout().catch(() => {});
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, ready, login, register, logout, setUser }),
    [user, ready, login, register, logout]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
