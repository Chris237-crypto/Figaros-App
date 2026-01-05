import { useEffect, useMemo, useState } from "react";
import { useTurnos } from "../hooks/useTurnos";
import "../styles/components/NuevosTurnos.css";
import { groupByLote } from "../lib/groupByLote";

const SERVICIOS = ["barba", "corte de cabello", "corte & barba", "otros"];

// Fecha de hoy en formato local YYYY-MM-DD
function todayLocalStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
const TODAY = todayLocalStr();

// Helpers WhatsApp
function toHumanDate(yyyy_mm_dd = "") {
  if (!yyyy_mm_dd) return "";
  const [y, m, d] = yyyy_mm_dd.split("-");
  return `${d}/${m}/${y}`;
}
function normalizePhoneE164(raw = "", defaultCountry = "+593") {
  const only = String(raw).replace(/[^\d+]/g, "");
  if (only.startsWith("+")) return only;
  const digits = only.replace(/\D/g, "");
  if (digits.startsWith("593")) return `+${digits}`;
  if (digits.length === 10 && digits.startsWith("0"))
    return `${defaultCountry}${digits.slice(1)}`;
  if (digits.length === 9) return `${defaultCountry}${digits}`;
  return `${defaultCountry}${digits}`;
}
function buildWhatsAppUrl(turno) {
  const phoneE164 = normalizePhoneE164(turno.telefono);
  const phoneWa = phoneE164.replace(/^\+/, "");
  const msg = `Hola ${
    turno.nombre
  }, te recordamos tu turno en la barbería el ${toHumanDate(
    turno.fecha
  )} a las ${turno.hora} (servicio: ${
    turno.servicio
  }). Responde este mensaje para confirmar o reprogramar. ¡Gracias!`;
  return `https://wa.me/${phoneWa}?text=${encodeURIComponent(msg)}`;
}

export default function NuevosTurnos() {
  const { turnos, addMany, update, remove } = useTurnos();

  const [form, setForm] = useState({
    nombre: "",
    servicio: "",
    otroServicio: "",
    fecha: "",
    hora: "",
    nTurnos: 1,
    telefono: "",
  });

  // UI estado móvil
  const [showMobileModal, setShowMobileModal] = useState(false);
  // --- NUEVO: popups móviles ---
  const [openSvc, setOpenSvc] = useState(false);
  const [openDate, setOpenDate] = useState(false);
  const [openTime, setOpenTime] = useState(false);

  // Horarios sugeridos 08:00–20:30 cada 30 min
  const HOURS = useMemo(() => {
    const arr = [];
    for (let h = 8; h <= 20; h++) {
      arr.push(`${String(h).padStart(2, "0")}:00`);
      arr.push(`${String(h).padStart(2, "0")}:30`);
    }
    return arr;
  }, []);

  const [editingId, setEditingId] = useState(null);
  const [filter, setFilter] = useState("");

  const turnosFiltrados = useMemo(() => {
    const q = filter.toLowerCase();
    return turnos.filter((t) =>
      [t.nombre, t.telefono, t.servicio].join(" ").toLowerCase().includes(q)
    );
  }, [turnos, filter]);

  // Agrupación por lote para escritorio (una fila por grupo)
  const filas = useMemo(() => groupByLote(turnosFiltrados), [turnosFiltrados]);

  // En móvil: orden simple por fecha/hora/nombre
  const cards = useMemo(() => {
    return [...turnosFiltrados].sort((a, b) => {
      const da = new Date(`${a.fecha}T${a.hora || "00:00"}`);
      const db = new Date(`${b.fecha}T${b.hora || "00:00"}`);
      return da - db || String(a.nombre).localeCompare(String(b.nombre));
    });
  }, [turnosFiltrados]);

  const servicioEfectivo =
    form.servicio === "otros" && form.otroServicio.trim()
      ? form.otroServicio.trim()
      : form.servicio;

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: name === "nTurnos" ? Number(value) : value,
    }));
  }

  function validate() {
    const errs = [];
    if (!form.nombre.trim()) errs.push("Nombre del cliente es obligatorio.");
    if (!form.servicio) errs.push("Selecciona un servicio.");
    if (form.servicio === "otros" && !form.otroServicio.trim())
      errs.push("Escribe el servicio en 'Otros'.");
    if (!form.fecha) errs.push("Selecciona la fecha.");
    if (form.fecha && form.fecha < TODAY)
      errs.push("La fecha no puede ser anterior a hoy.");
    if (!form.hora) errs.push("Selecciona la hora.");
    if (!form.nTurnos || form.nTurnos < 1)
      errs.push("N° Turnos debe ser al menos 1.");
    return errs;
  }

  function onSubmit(e) {
    e?.preventDefault?.();
    const errs = validate();
    if (errs.length) return alert(errs.join("\n"));

    const base = {
      nombre: form.nombre.trim(),
      servicio: servicioEfectivo,
      fecha: form.fecha,
      hora: form.hora,
      telefono: form.telefono.trim(),
      createdAt: Date.now(),
    };

    const nuevo = {
      ...base,
      id: crypto.randomUUID(),
      nTurnos: form.nTurnos, // lo consume el backend como lote
    };

    addMany([nuevo]);
    // limpiar y cerrar modal en móvil
    setForm((prev) => ({
      ...prev,
      nombre: "",
      otroServicio: "",
      nTurnos: 1,
      telefono: "",
    }));
    setShowMobileModal(false);
  }

  function startEdit(id) {
    setEditingId(id);
  }
  function cancelEdit() {
    setEditingId(null);
  }
  function saveEdit(id, draft) {
    update(id, draft);
    setEditingId(null);
  }

  return (
    <section className="nt-container">
      {/* Header común */}
      <header className="nt-header">
        <h2 className="nt-title">Nuevos Turnos</h2>
        <input
          className="nt-input nt-search"
          placeholder="Buscar por nombre, teléfono o servicio…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </header>

      {/* === FORMULARIO ESCRITORIO (se oculta en móvil) === */}
      <form className="nt-form" onSubmit={onSubmit}>
        <div className="nt-grid">
          <div className="nt-field">
            <label>Nombre del cliente</label>
            <input
              name="nombre"
              className="nt-input"
              value={form.nombre}
              onChange={handleChange}
              placeholder="Ej. Ronald Angulo"
            />
          </div>

          <div className="nt-field">
            <label>Servicio</label>
            <select
              name="servicio"
              className="nt-input nt-select"
              value={form.servicio}
              onChange={handleChange}
            >
              <option value="">— Selecciona —</option>
              {SERVICIOS.map((s) => (
                <option key={s} value={s} className="nt-option">
                  {s}
                </option>
              ))}
            </select>
          </div>

          {form.servicio === "otros" && (
            <div className="nt-field">
              <label>Otros (especifica)</label>
              <input
                name="otroServicio"
                className="nt-input"
                value={form.otroServicio}
                onChange={handleChange}
                placeholder="Describe el servicio"
              />
            </div>
          )}

          <div className="nt-field">
            <label>Fecha</label>
            <input
              type="date"
              name="fecha"
              className="nt-input"
              value={form.fecha}
              onChange={handleChange}
              min={TODAY}
            />
          </div>

          <div className="nt-field">
            <label>Hora</label>
            <input
              type="time"
              name="hora"
              className="nt-input"
              value={form.hora}
              onChange={handleChange}
            />
          </div>

          <div className="nt-field">
            <label>N° Turnos</label>
            <input
              type="number"
              min={1}
              name="nTurnos"
              className="nt-input"
              value={form.nTurnos}
              onChange={handleChange}
            />
          </div>

          <div className="nt-field">
            <label>Número Telefónico (opcional)</label>
            <input
              name="telefono"
              className="nt-input"
              value={form.telefono}
              onChange={handleChange}
              placeholder="9XXXXXXXX"
            />
          </div>
        </div>

        <div className="nt-submit">
          <button className="nt-btn nt-btn--primary" type="submit">
            Agregar turno(s)
          </button>
        </div>
      </form>

      {/* === LISTA ESCRITORIO (tabla) === */}
      <div className="nt-tableWrapper">
        <table className="nt-table">
          <thead>
            <tr>
              <th>Periodo</th>
              <th>Turno</th>
              <th>Cliente</th>
              <th>Servicio</th>
              <th>Fecha</th>
              <th>Hora</th>
              <th>Teléfono</th>
              <th style={{ width: 140 }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filas.length === 0 && (
              <tr>
                <td colSpan={8} className="nt-empty">
                  Sin turnos por ahora.
                </td>
              </tr>
            )}

            {filas.map((t) => (
              <TurnoRow
                key={t.id}
                turno={t}
                editing={editingId === t.id}
                onEdit={() => startEdit(t.id)}
                onCancel={cancelEdit}
                onSave={saveEdit}
                onRemove={() => Promise.all((t._ids || [t.id]).map(remove))}
              />
            ))}
          </tbody>
        </table>
        <div className="nt-count">
          Se encontraron {filas.length} resultados.
        </div>
      </div>

      {/* === LISTA MÓVIL (cards) — se muestra solo en móvil con CSS === */}
      <div className="nt-mobile-list">
        {cards.map((t) => {
          const periodo = t.fecha ? new Date(t.fecha).getFullYear() : "";
          return (
            <article className="nt-card" key={t.id}>
              <div className="nt-card-top">
                <div className="nt-card-name">{t.nombre}</div>
                <div className="nt-card-actions">
                  <button
                    className="nt-icon-btn"
                    title="Editar"
                    onClick={() => startEdit(t.id)}
                  >
                    ✏️
                  </button>
                  <button
                    className="nt-icon-btn nt-icon-danger"
                    title="Eliminar"
                    onClick={() => remove(t.id)}
                  >
                    🗑️
                  </button>
                </div>
              </div>

              <div className="nt-card-sub">{t.servicio}</div>

              <div className="nt-card-grid">
                <div className="nt-card-item">
                  <span className="nt-card-label">Turno</span>
                  <span className="nt-card-value">{t.turnoIndex ?? 1}</span>
                </div>
                <div className="nt-card-item">
                  <span className="nt-card-label">Periodo</span>
                  <span className="nt-card-value">{periodo}</span>
                </div>
                <div className="nt-card-item">
                  <span className="nt-card-label">Fecha</span>
                  <span className="nt-card-value">{t.fecha}</span>
                </div>
                <div className="nt-card-item">
                  <span className="nt-card-label">Hora</span>
                  <span className="nt-card-value">{t.hora}</span>
                </div>
              </div>

              {t.telefono ? (
                <a
                  className="nt-btn-whatsapp nt-card-wa"
                  href={buildWhatsAppUrl(t)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Enviar mensaje por WhatsApp
                </a>
              ) : (
                <button className="nt-btn nt-card-wa" disabled>
                  WhatsApp no disponible
                </button>
              )}
            </article>
          );
        })}

        <div className="nt-mobile-count">
          Se encontraron {cards.length} resultados
        </div>
      </div>

      {/* === FAB móvil === */}
      <button
        className="nt-fab"
        onClick={() => setShowMobileModal(true)}
        aria-label="Agregar turno"
      >
        <span className="nt-fab-plus">＋</span>
        <span>Agregar turno</span>
      </button>

      {/* === MODAL móvil para “Nuevo turno” === */}
      {showMobileModal && (
        <div className="nt-modal" role="dialog" aria-modal="true">
          <div
            className="nt-modal-backdrop"
            onClick={() => setShowMobileModal(false)}
          />
          <div className="nt-modal-content">
            <div className="nt-modal-head">
              <h3>Nuevo turno</h3>
              <button
                className="nt-icon-btn"
                onClick={() => setShowMobileModal(false)}
                aria-label="Cerrar"
              >
                ✕
              </button>
            </div>

            <form className="nt-modal-form" onSubmit={onSubmit}>
              <div className="nt-field">
                <label>Nombre del cliente</label>
                <div className="nt-input-with-sufix">
                  <input
                    name="nombre"
                    className="nt-input"
                    value={form.nombre}
                    onChange={handleChange}
                    placeholder="Ej. Ronald Angulo"
                  />
                  {/* Tres puntos decorativos del mockup */}
                  <span className="nt-input-kebab">•••</span>
                </div>
              </div>

              <div className="nt-field">
                <label>Servicio</label>
                <button
                  type="button"
                  className="nt-input nt-input-btn"
                  onClick={() => setOpenSvc(true)}
                >
                  {form.servicio || "— Selecciona —"}
                </button>
              </div>

              {form.servicio === "otros" && (
                <div className="nt-field">
                  <label>Otros (especifica)</label>
                  <input
                    name="otroServicio"
                    className="nt-input"
                    value={form.otroServicio}
                    onChange={handleChange}
                    placeholder="Describe el servicio"
                  />
                </div>
              )}

              <div className="nt-row-2">
                <div className="nt-field">
                  <label>Fecha</label>
                  <button
                    type="button"
                    className="nt-input nt-input-btn"
                    onClick={() => setOpenDate(true)}
                  >
                    {form.fecha || "— Selecciona —"}
                  </button>
                </div>
                <div className="nt-field">
                  <label>Hora</label>
                  <button
                    type="button"
                    className="nt-input nt-input-btn"
                    onClick={() => setOpenTime(true)}
                  >
                    {form.hora || "— Selecciona —"}
                  </button>
                </div>
              </div>

              <div className="nt-field">
                <label>N° Turnos</label>
                <input
                  type="number"
                  min={1}
                  name="nTurnos"
                  className="nt-input"
                  value={form.nTurnos}
                  onChange={handleChange}
                />
              </div>

              <div className="nt-row-2">
                <div className="nt-field">
                  <label>Número Telefónico (opcional)</label>
                  <input
                    name="telefono"
                    className="nt-input"
                    value={form.telefono}
                    onChange={handleChange}
                    placeholder="9XXXXXXXX"
                  />
                </div>
                <div className="nt-field nt-field--trash">
                  <label>&nbsp;</label>
                  <button
                    type="button"
                    className="nt-btn nt-btn--danger-soft"
                    onClick={() => {
                      setForm({
                        nombre: "",
                        servicio: "",
                        otroServicio: "",
                        fecha: "",
                        hora: "",
                        nTurnos: 1,
                        telefono: "",
                      });
                    }}
                  >
                    Del
                  </button>
                </div>
              </div>

              <button
                className="nt-btn nt-btn--primary nt-btn-block"
                type="submit"
              >
                Agregar turno(s)
              </button>
            </form>
          </div>
        </div>
      )}
      {openSvc && (
        <Sheet title="Selecciona un servicio" onClose={() => setOpenSvc(false)}>
          <div className="nt-list">
            {SERVICIOS.map((s) => (
              <button
                key={s}
                className="nt-list-item"
                onClick={() => {
                  setForm((p) => ({ ...p, servicio: s, otroServicio: "" }));
                  setOpenSvc(false);
                }}
              >
                {s}
              </button>
            ))}
          </div>

          {form.servicio === "otros" && (
            <div className="nt-field" style={{ marginTop: 10 }}>
              <label>Otros (especifica)</label>
              <input
                name="otroServicio"
                className="nt-input"
                value={form.otroServicio}
                onChange={handleChange}
                placeholder="Describe el servicio"
              />
            </div>
          )}
        </Sheet>
      )}

      {openDate && (
        <Sheet title="Selecciona la fecha" onClose={() => setOpenDate(false)}>
          <MiniCalendar
            value={form.fecha}
            min={TODAY}
            onChange={(val) => {
              setForm((p) => ({ ...p, fecha: val }));
              setOpenDate(false);
            }}
          />
        </Sheet>
      )}

      {openTime && (
        <Sheet title="Selecciona la hora" onClose={() => setOpenTime(false)}>
          <TimePicker
            value={form.hora}
            onCancel={() => setOpenTime(false)}
            onConfirm={(val) => {
              setForm((p) => ({ ...p, hora: val }));
              setOpenTime(false);
            }}
          />
        </Sheet>
      )}
    </section>
  );
}

// === COMPONENTES AUXILIARES PARA POPUPS MÓVILES ===
function Sheet({ title, onClose, children }) {
  return (
    <div className="nt-sheet" role="dialog" aria-modal="true">
      <div className="nt-sheet-backdrop" onClick={onClose} />
      <div className="nt-sheet-content" role="document">
        <div className="nt-sheet-head">
          <h4>{title}</h4>
          <button className="nt-icon-btn" aria-label="Cerrar" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="nt-sheet-body">{children}</div>
      </div>
    </div>
  );
}

function MiniCalendar({ value, min, onChange }) {
  const parseISO = (s) => {
    if (!s) return null;
    const [y, m, d] = String(s).split("-").map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  };
  const fmt = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;

  const today = new Date();
  const minDate = min ? parseISO(min) : null;
  const [view, setView] = useState(value ? parseISO(value) : today);

  // Matriz 6x7 iniciando en lunes
  const year = view.getFullYear();
  const month = view.getMonth();
  const first = new Date(year, month, 1);
  const startDow = (first.getDay() + 6) % 7; // 0=Lunes
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevDays = new Date(year, month, 0).getDate();

  const cells = [];
  for (let i = 0; i < 42; i++) {
    const dayNum =
      i < startDow
        ? prevDays - startDow + i + 1
        : i < startDow + daysInMonth
        ? i - startDow + 1
        : i - (startDow + daysInMonth) + 1;

    const cellMonth =
      i < startDow ? month - 1 : i < startDow + daysInMonth ? month : month + 1;
    const cellDate = new Date(year, cellMonth, dayNum);
    const inThisMonth = cellMonth === month;

    const disabled =
      (minDate &&
        cellDate <
          new Date(
            minDate.getFullYear(),
            minDate.getMonth(),
            minDate.getDate()
          )) ||
      false;

    cells.push({ date: cellDate, inThisMonth, disabled });
  }

  const selected = value ? parseISO(value) : null;

  return (
    <div className="nt-cal">
      <div className="nt-cal-head">
        <button
          className="nt-icon-btn"
          onClick={() => setView(new Date(year, month - 1, 1))}
          aria-label="Mes anterior"
        >
          ←
        </button>
        <div className="nt-cal-title">
          {view.toLocaleDateString("es-ES", { month: "long", year: "numeric" })}
        </div>
        <button
          className="nt-icon-btn"
          onClick={() => setView(new Date(year, month + 1, 1))}
          aria-label="Mes siguiente"
        >
          →
        </button>
      </div>

      <div className="nt-cal-week">
        {["LU", "MA", "MI", "JU", "VI", "SA", "DO"].map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>

      <div className="nt-cal-grid">
        {cells.map(({ date, inThisMonth, disabled }, i) => {
          const isSelected =
            selected &&
            date.getFullYear() === selected.getFullYear() &&
            date.getMonth() === selected.getMonth() &&
            date.getDate() === selected.getDate();

          return (
            <button
              key={i}
              className={[
                "nt-cal-day",
                inThisMonth ? "" : "is-muted",
                disabled ? "is-disabled" : "",
                isSelected ? "is-selected" : "",
              ].join(" ")}
              disabled={disabled}
              onClick={() => onChange(fmt(date))}
            >
              {date.getDate()}
            </button>
          );
        })}
      </div>

      <div className="nt-cal-actions">
        <button className="nt-btn" onClick={() => onChange(fmt(today))}>
          Hoy
        </button>
      </div>
    </div>
  );
}
function TimePicker({ value, onConfirm, onCancel }) {
  const pad2 = (n) => String(n).padStart(2, "0");

  // Tomar valor inicial "HH:MM" si existe; si no, 08:00
  let initH = 8, initM = 0;
  if (value && /^\d{2}:\d{2}$/.test(value)) {
    const [h, m] = value.split(":").map((x) => parseInt(x, 10));
    if (!Number.isNaN(h)) initH = Math.min(Math.max(h, 0), 23);
    if (!Number.isNaN(m)) initM = Math.min(Math.max(m, 0), 59);
  }

  const [hh, setHh] = useState(initH);
  const [mm, setMm] = useState(initM);

  const clamp = (v, lo, hi) => Math.min(Math.max(Number(v || 0), lo), hi);

  return (
    <div className="nt-timepicker">
      <div className="nt-timepair">
        <div className="nt-timecol">
          <label>Hora</label>
          <input
            type="number"
            className="nt-input nt-input-num"
            min="0"
            max="23"
            value={hh}
            onChange={(e) => setHh(e.target.value)}
            onBlur={() => setHh((h) => clamp(h, 0, 23))}
            inputMode="numeric"
            pattern="[0-9]*"
          />
        </div>
        <div className="nt-timecol">
          <label>Minutos</label>
          <input
            type="number"
            className="nt-input nt-input-num"
            min="0"
            max="59"
            value={mm}
            onChange={(e) => setMm(e.target.value)}
            onBlur={() => setMm((m) => clamp(m, 0, 59))}
            inputMode="numeric"
            pattern="[0-9]*"
          />
        </div>
      </div>

      <div className="nt-timepreview">
        Seleccionada: {pad2(clamp(hh, 0, 23))}:{pad2(clamp(mm, 0, 59))}
      </div>

      <div className="nt-sheet-actions">
        <button className="nt-btn" onClick={onCancel}>Cancelar</button>
        <button
          className="nt-btn nt-btn--primary"
          onClick={() => onConfirm(`${pad2(clamp(hh,0,23))}:${pad2(clamp(mm,0,59))}`)}
        >
          Guardar
        </button>
      </div>
    </div>
  );
}

function TurnoRow({ turno, editing, onEdit, onCancel, onSave, onRemove }) {
  const [draft, setDraft] = useState(() => ({
    ...turno,
    nTurnos: turno._count || 1,
  }));
  useEffect(() => {
    if (editing) setDraft({ ...turno, nTurnos: turno._count || 1 });
  }, [editing, turno]);

  if (!editing) {
    const periodo = turno.fecha ? new Date(turno.fecha).getFullYear() : "";
    return (
      <tr>
        <td>{periodo}</td>
        <td>{turno._count ?? 1}</td>
        <td>{turno.nombre}</td>
        <td>{turno.servicio}</td>
        <td>{turno.fecha}</td>
        <td>{turno.hora}</td>
        <td>{turno.telefono}</td>
        <td className="nt-actionsCell">
          {turno.telefono ? (
            <a
              className="nt-btn-whatsapp"
              href={buildWhatsAppUrl(turno)}
              target="_blank"
              rel="noopener noreferrer"
              title="Enviar WhatsApp"
            >
              WhatsApp
            </a>
          ) : (
            <button className="nt-btn" disabled title="Sin teléfono">
              WhatsApp
            </button>
          )}
          <button
            className="nt-btn nt-btn--ghost"
            onClick={onEdit}
            title="Editar"
          >
            ✏️
          </button>
          <button
            className="nt-btn nt-btn--ghost nt-danger"
            onClick={onRemove}
            title="Eliminar"
          >
            🗑️
          </button>
        </td>
      </tr>
    );
  }

  return (
    <tr className="nt-rowEditing">
      <td>{draft.fecha ? new Date(draft.fecha).getFullYear() : ""}</td>
      <td>
        <input
          type="number"
          min={1}
          className="nt-input nt-input--sm"
          value={draft.nTurnos ?? 1}
          onChange={(e) =>
            setDraft({ ...draft, nTurnos: Number(e.target.value) || 1 })
          }
        />
      </td>
      <td>
        <input
          className="nt-input nt-input--sm"
          value={draft.nombre}
          onChange={(e) => setDraft({ ...draft, nombre: e.target.value })}
        />
      </td>
      <td>
        <input
          className="nt-input nt-input--sm"
          value={draft.servicio}
          onChange={(e) => setDraft({ ...draft, servicio: e.target.value })}
        />
      </td>
      <td>
        <input
          type="date"
          className="nt-input nt-input--sm"
          value={draft.fecha}
          onChange={(e) => setDraft({ ...draft, fecha: e.target.value })}
          min={TODAY}
        />
      </td>
      <td>
        <input
          type="time"
          className="nt-input nt-input--sm"
          value={draft.hora}
          onChange={(e) => setDraft({ ...draft, hora: e.target.value })}
        />
      </td>
      <td>
        <input
          className="nt-input nt-input--sm"
          value={draft.telefono}
          onChange={(e) => setDraft({ ...draft, telefono: e.target.value })}
        />
      </td>
      <td className="nt-actionsCell">
        <button
          className="nt-btn nt-btn--primary nt-btn--sm"
          onClick={() => onSave(turno.id, draft)}
        >
          Guardar
        </button>
        <button className="nt-btn nt-btn--ghost nt-btn--sm" onClick={onCancel}>
          Cancelar
        </button>
      </td>
    </tr>
  );
}
