import React, { useState } from "react";
import Sidebar from "./components/Sidebar";
import NuevosTurnos from "./pages/NuevosTurnos";
import TablaTurnos from "./pages/TablaTurnos.jsx";
import Auth from "./pages/Auth";
import { AuthProvider, useAuth } from "./hooks/useAuth.jsx";
import "./App.css";

function Placeholder({ title }) {
  return (
    <section>
      <h1>{title}</h1>
      <p>Contenido en construcción…</p>
    </section>
  );
}

// Contenedor de la app cuando SÍ hay sesión
function Shell({ active, setActive }) {
  return (
    <div className="app-container">
      <Sidebar active={active} onNavigate={setActive} />
      <main className="main-content">
        {active === "nuevos" && <NuevosTurnos />}
        {active === "turnos" && <Placeholder title="Dashboard de Turnos" />}
        {active === "tabla"  && <TablaTurnos />}
      </main>
    </div>
  );
}

// Decide qué mostrar según sesión
function Gate() {
  const { user, ready } = useAuth();
  const [active, setActive] = useState("tabla"); // al entrar, vamos a TablaTurnos

  if (!ready) return null;             // aquí podrías poner un loader

  // Si no hay sesión: muestra Login/Registro (sin sidebar)
  if (!user) {
    return <Auth onSuccess={() => setActive("tabla")} />;
  }

  // Con sesión: muestra la app normal
  return <Shell active={active} setActive={setActive} />;
}

export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  );
}
