// src/components/Sidebar.jsx
import React, { useState } from "react";
import "../styles/components/Sidebar.css";
import { useAuth } from "../hooks/useAuth.jsx";

const Sidebar = ({ active = "turnos", onNavigate = () => {} }) => {
  const [isOpen, setIsOpen] = useState(false);
  const { logout, loading } = useAuth();

  const items = [
    { key: "turnos", label: "Turnos" },
    { key: "nuevos", label: "Nuevos Turnos" },
    { key: "tabla",  label: "Tabla de Turnos" },
    { key: "salir",  label: loading ? "Cerrando..." : "Salir" },
  ];

  const toggleSidebar = () => setIsOpen(!isOpen);

  const handleClick = async (key) => {
    if (key === "salir") {
      try {
        await logout();     // ← cierra la sesión
      } finally {
        setIsOpen(false);   // cierra el menú lateral
      }
      return;
    }
    onNavigate(key);
    setIsOpen(false);
  };

  return (
    <div className="sidebar-container">
      <button className="menu-btn" onClick={toggleSidebar} aria-label="Abrir menú">
        ☰
      </button>

      <nav className={`sidebar ${isOpen ? "open" : ""}`}>
        <ul>
          {items.map((it) => (
            <li
              key={it.key}
              className={active === it.key ? "active" : ""}
              onClick={() => handleClick(it.key)}
              aria-current={active === it.key ? "page" : undefined}
            >
              {it.label}
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
};

export default Sidebar;
