// src/pages/Auth.jsx
import { useState } from "react";
import { useAuth } from "../hooks/useAuth.jsx";
import "../styles/components/Auth.css";

export default function Auth({ onSuccess }) {
  const { register, login, resend, loading } = useAuth();
  const [tab, setTab] = useState("login"); // "login" | "register"
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const [fLogin, setFLogin] = useState({ email: "", password: "" });
  const [fReg, setFReg] = useState({ name: "", email: "", password: "", confirm: "" });

  const handleLogin = async (e) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    try {
      const payload = {
        email: fLogin.email.trim().toLowerCase(),
        password: fLogin.password,
      };
      const res = await login(payload);
      if (res?.ok) {
        setMsg("Sesión iniciada ✅");
        onSuccess?.(); // <- avisa a App.jsx para ir a TablaTurnos
      }
    } catch (e) {
      const m = e?.response?.data?.error || "No se pudo iniciar sesión";
      setErr(m);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    try {
      if (fReg.password !== fReg.confirm) throw new Error("Las contraseñas no coinciden.");
      const payload = {
        name: fReg.name.trim(),
        email: fReg.email.trim().toLowerCase(),
        password: fReg.password,
      };
      await register(payload);
      setMsg("Cuenta creada. Revisa tu correo para verificarla ✅");
      setTab("login"); // volvemos a login para que el usuario entre tras verificar
      // Si tu backend LOGUEA automáticamente en el registro, puedes llamar:
      // onSuccess?.();
    } catch (e) {
      setErr(e?.response?.data?.error || e.message || "No se pudo registrar");
    }
  };

  const handleResend = async () => {
    setMsg("");
    setErr("");
    try {
      const email = fLogin.email.trim().toLowerCase();
      await resend(email);
      setMsg("Hemos reenviado el enlace de verificación ✅");
    } catch (e) {
      setErr(e?.response?.data?.error || "No se pudo reenviar el correo");
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div className="auth-tabs">
          <button
            className={tab === "login" ? "active" : ""}
            onClick={() => {
              setTab("login");
              setErr("");
              setMsg("");
            }}
          >
            Iniciar sesión
          </button>
          <button
            className={tab === "register" ? "active" : ""}
            onClick={() => {
              setTab("register");
              setErr("");
              setMsg("");
            }}
          >
            Crear cuenta
          </button>
        </div>

        {msg && <div className="auth-msg ok">{msg}</div>}
        {err && <div className="auth-msg err">{err}</div>}

        {tab === "login" ? (
          <form className="auth-form" onSubmit={handleLogin}>
            <div className="af-field">
              <label>Correo</label>
              <input
                type="email"
                value={fLogin.email}
                onChange={(e) => setFLogin({ ...fLogin, email: e.target.value })}
                placeholder="tucorreo@ejemplo.com"
                required
              />
            </div>
            <div className="af-field">
              <label>Contraseña</label>
              <input
                type="password"
                value={fLogin.password}
                onChange={(e) => setFLogin({ ...fLogin, password: e.target.value })}
                placeholder="••••••••"
                required
              />
            </div>

            <button className="af-btn af-btn-primary" disabled={loading}>
              {loading ? "Ingresando…" : "Ingresar"}
            </button>

            <div className="auth-help">
              ¿No te llegó el correo de verificación?&nbsp;
              <button
                type="button"
                className="link"
                onClick={handleResend}
                disabled={!fLogin.email || loading}
              >
                Reenviar verificación
              </button>
            </div>
          </form>
        ) : (
          <form className="auth-form" onSubmit={handleRegister}>
            <div className="af-field">
              <label>Nombre</label>
              <input
                value={fReg.name}
                onChange={(e) => setFReg({ ...fReg, name: e.target.value })}
                placeholder="Tu nombre"
                required
              />
            </div>
            <div className="af-field">
              <label>Correo</label>
              <input
                type="email"
                value={fReg.email}
                onChange={(e) => setFReg({ ...fReg, email: e.target.value })}
                placeholder="tucorreo@ejemplo.com"
                required
              />
            </div>
            <div className="af-row">
              <div className="af-field">
                <label>Contraseña</label>
                <input
                  type="password"
                  value={fReg.password}
                  onChange={(e) => setFReg({ ...fReg, password: e.target.value })}
                  placeholder="Mínimo 6 caracteres"
                  required
                />
              </div>
              <div className="af-field">
                <label>Confirmar</label>
                <input
                  type="password"
                  value={fReg.confirm}
                  onChange={(e) => setFReg({ ...fReg, confirm: e.target.value })}
                  placeholder="Repite la contraseña"
                  required
                />
              </div>
            </div>

            <button className="af-btn af-btn-primary" disabled={loading}>
              {loading ? "Creando…" : "Crear cuenta"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
