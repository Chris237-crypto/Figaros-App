// src/hooks/useAuth.js
import { createContext, useContext, useEffect, useState, useMemo } from "react";
import { api } from "../lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser]   = useState(null);
  const [ready, setReady] = useState(false); // sabemos cuándo terminó el chequeo inicial
  const [loading, setLoading] = useState(false);

  // Cargar sesión (cookie) al montar
  useEffect(() => {
    api.get("/api/auth/me")
      .then(r => setUser(r.data.user))
      .catch(() => {}) // no logueado
      .finally(() => setReady(true));
  }, []);

  const register = async ({ name, email, password }) => {
    setLoading(true);
    try {
      await api.post("/api/auth/register", { name, email, password });
      // No iniciamos sesión aquí: requiere verificar el correo
      return { ok: true };
    } finally { setLoading(false); }
  };

  const login = async ({ email, password }) => {
    setLoading(true);
    try {
      const { data } = await api.post("/api/auth/login", { email, password });
      setUser(data.user);
      return { ok: true };
    } finally { setLoading(false); }
  };

  const resend = async (email) => {
    await api.post("/api/auth/resend", { email });
    return { ok: true };
  };

  const logout = async () => {
    await api.post("/api/auth/logout");
    setUser(null);
  };

  const value = useMemo(() => ({ user, ready, loading, register, login, resend, logout }), [user, ready, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de <AuthProvider>.");
  return ctx;
};

