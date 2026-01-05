import { useMemo, useState, useEffect } from "react";
import { useTurnos } from "../hooks/useTurnos";
import "../styles/components/TablaTurnos.css";

/* ===== Config ===== */
const WORK_DAYS = 7;   // Lunes → Domingo

// Slots de 30 min para la grilla (desde 09:30 hasta 22:00)
const SLOT_START = "09:30";
const SLOT_END = "22:00";
const SLOT_STEP_MIN = 30;

// Rotación automática (ms)
const ROTATE_MS = 3000;
/* ================== */

const SERVICE_CLASS = (s) => {
  const v = (s || "").toLowerCase().trim();
  if (v.includes("corte & barba")) return "svc-corte-barba";
  if (v.includes("corte")) return "svc-corte";
  if (v.includes("barba")) return "svc-barba";
  return "svc-otros";
};

function fmtDayHeader(d) {
  const dias = ["DOM", "LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB"];
  const meses = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"];
  return `${dias[d.getDay()]}, ${meses[d.getMonth()]} ${String(d.getDate()).padStart(2, "0")}`;
}
function toDateOnly(yyyy_mm_dd) {
  const d = new Date(`${yyyy_mm_dd}T00:00:00`);
  d.setHours(0, 0, 0, 0);
  return d;
}
function startOfWeekMonday(ref = new Date()) {
  const d = new Date(ref);
  d.setHours(0, 0, 0, 0);
  const day = (d.getDay() + 6) % 7; // lunes=0
  d.setDate(d.getDate() - day);
  return d;
}
function addDays(d, n) {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}
function diffInDays(a, b) {
  const ms = toDateOnly(a).getTime() - toDateOnly(b).getTime();
  return Math.round(ms / 86400000);
}

// Helpers de tiempo para slots de 30m
const toMin = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
function generateSlots(start = SLOT_START, end = SLOT_END, stepMin = SLOT_STEP_MIN) {
  const out = [];
  for (let m = toMin(start); m <= toMin(end); m += stepMin) {
    const h = Math.floor(m / 60);
    const mm = m % 60;
    out.push(`${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`);
  }
  return out;
}
// Devuelve el índice de slot (floor) dentro de la grilla, o -1 si está fuera del rango
function findSlotIndex(hhmm, start = SLOT_START, end = SLOT_END, stepMin = SLOT_STEP_MIN) {
  const m = toMin(hhmm);
  const ms = toMin(start);
  const me = toMin(end);
  if (m < ms || m > me) return -1;
  return Math.floor((m - ms) / stepMin); // floor: 12:59 y 12:40 -> 12:30
}
function groupByLote(turnos = []) {
  const map = new Map();
  for (const t of turnos) {
    const key = t.grupoId || `${t.fecha}|${t.hora}|${t.nombre}`; // fallback si no hay grupoId
    let acc = map.get(key);
    if (!acc) {
      acc = { ...t, _count: 0, _ids: [] };
    }
    acc._count += 1;
    acc._ids.push(t.id);

    // usa el de menor turnoIndex como “representante”
    const curIdx = typeof acc.turnoIndex === "number" ? acc.turnoIndex : Infinity;
    const nextIdx = typeof t.turnoIndex === "number" ? t.turnoIndex : Infinity;
    if (nextIdx < curIdx) acc = { ...t, _count: acc._count, _ids: acc._ids };

    map.set(key, acc);
  }
  // orden igual que tu tabla actual (fecha asc, hora asc, nombre asc)
  return Array.from(map.values()).sort((a, b) => {
    const d = a.fecha.localeCompare(b.fecha);
    if (d) return d;
    const h = a.hora.localeCompare(b.hora);
    if (h) return h;
    return String(a.nombre || "").localeCompare(String(b.nombre || ""));
  });
}


export default function TablaTurnos() {
  const { turnos } = useTurnos();
  
  const [anchor, setAnchor] = useState(() => startOfWeekMonday(new Date()));

  // Índice activo por celda (paginación local de duplicados)
  const [pageByCell, setPageByCell] = useState({});
  const setPage = (key, i) => setPageByCell(prev => ({ ...prev, [key]: i }));

  // Pausa por celda al hacer hover (para leer o navegar manualmente)
  const [pausedCells, setPausedCells] = useState({});
  const setPaused = (key, val) => setPausedCells(prev => ({ ...prev, [key]: val }));

  const weekStart = useMemo(() => startOfWeekMonday(anchor), [anchor]);
  const days = useMemo(
    () => Array.from({ length: WORK_DAYS }, (_, i) => addDays(weekStart, i)),
    [weekStart]
  );

  // Slots de 30 min para filas
  const slots = useMemo(() => generateSlots(), []);

  // Turnos solo de la semana visible
  const turnosSemana = useMemo(() => {
    const wStart = toDateOnly(weekStart.toISOString().slice(0, 10));
    const wEnd = toDateOnly(addDays(weekStart, WORK_DAYS - 1).toISOString().slice(0, 10));
    return turnos.filter(t => {
      if (!t.fecha || !t.hora) return false;
      const d = toDateOnly(t.fecha);
      return d >= wStart && d <= wEnd;
    });
  }, [turnos, weekStart]);

  // Agrupar por celda (fecha + índice de slot)
  const groups = useMemo(() => {
    const g = new Map();
    const weekStartStr = weekStart.toISOString().slice(0, 10);
    for (const t of turnosSemana) {
      if (!t.fecha || !t.hora) continue;

      const col = 2 + diffInDays(t.fecha, weekStartStr); // columna del día
      const slotIdx = findSlotIndex(t.hora);
      if (slotIdx === -1) continue; // fuera del rango 09:30–22:00

      const row = 2 + slotIdx;
      const cellKey = `${t.fecha}|${slotIdx}`;

      if (!g.has(cellKey)) g.set(cellKey, { col, row, items: [] });

      g.get(cellKey).items.push({
        ...t,
        _virtualIdx: 0,
        _virtualKey: t.id || cellKey,
      });


    }
    return g;
  }, [turnosSemana, weekStart]);

  // === Rotación automática cada 3s solo en celdas con duplicados ===
  useEffect(() => {
    const id = setInterval(() => {
      setPageByCell(prev => {
        const next = { ...prev };
        for (const [key, val] of groups.entries()) {
          const grouped = groupByLote(val.items || []);   // 👈 ahora por grupos
          if (grouped.length <= 1) {
            if (key in next) delete next[key];
            continue;
          }
          if (pausedCells[key]) continue;

          const current = next[key] ?? 0;
          const adv = (current + 1) % grouped.length;
          next[key] = adv;
        }
        return next;
      });
    }, ROTATE_MS);

    return () => clearInterval(id);
  }, [groups, pausedCells]);


  return (
    <section className="tabla-wrap">
      <header className="tabla-head">
        <div className="tabla-head-left">
          <h2 className="tabla-title">Tabla de Turnos</h2>

          {/* Leyenda junto al título */}
          <div className="tabla-legend-inline">
            <span><i className="lg lg-corte" /> Corte de cabello</span>
            <span><i className="lg lg-barba" /> Barba</span>
            <span><i className="lg lg-corte-barba" /> Corte & barba</span>
            <span><i className="lg lg-otros" /> Otros</span>
          </div>
        </div>

        <div className="tabla-controls">
          <button className="nt-btn" onClick={() => setAnchor(addDays(anchor, -7))}>← Semana</button>
          <button className="nt-btn" onClick={() => setAnchor(startOfWeekMonday(new Date()))}>Hoy</button>
          <button className="nt-btn" onClick={() => setAnchor(addDays(anchor, 7))}>Semana →</button>
        </div>
      </header>

      <div
        className="calendar-grid"
        style={{
          gridTemplateColumns: `100px repeat(${WORK_DAYS}, 1fr)`,
          gridTemplateRows: `40px repeat(${slots.length}, minmax(var(--slot-min-h), auto))`,
        }}
      >
        {/* Encabezados de días */}
        <div className="cal-corner" style={{ gridColumn: 1, gridRow: 1 }} />
        {days.map((d, i) => (
          <div
            key={i}
            className="cal-dayHeader"
            style={{ gridColumnStart: 2 + i, gridRowStart: 1 }}
          >
            {fmtDayHeader(d)}
          </div>
        ))}

        {/* Columna de horas (slots de 30m) */}
        {slots.map((t, i) => (
          <div
            key={t}
            className="cal-hourLabel"
            style={{ gridColumnStart: 1, gridRowStart: 2 + i }}
          >
            {t}
          </div>
        ))}

        {/* Rejilla de fondo (celdas) */}
        {days.map((_, di) =>
          slots.map((_, si) => (
            <div
              key={`cell-${di}-${si}`}
              className="cal-cell"
              style={{ gridColumnStart: 2 + di, gridRowStart: 2 + si }}
            />
          ))
        )}

        {/* Celdas con paginación local (auto y manual) */}
        {Array.from(groups.entries()).map(([cellKey, { col, row, items }]) => {
          // agrupa por lote (grupoId) y usa un representante por grupo
          const grouped = groupByLote(items);

          // ordena grupos por hora y nombre (como antes)
          const sorted = [...grouped].sort((a, b) => {
            const toMinLocal = (hhmm) => {
              const [h, m] = hhmm.split(":").map(Number);
              return h * 60 + m;
            };
            const dm = toMinLocal(a.hora) - toMinLocal(b.hora);
            return dm !== 0 ? dm : String(a.nombre || "").localeCompare(String(b.nombre || ""));
          });

          const hasDup = sorted.length > 1;        // ahora “dup” = más de un grupo en la celda
          const idx = pageByCell[cellKey] ?? 0;
          const safeIdx = Math.min(Math.max(idx, 0), sorted.length - 1);
          const t = sorted[safeIdx];

          const goPrev = () => setPage(cellKey, Math.max(safeIdx - 1, 0));
          const goNext = () => setPage(cellKey, Math.min(safeIdx + 1, sorted.length - 1));

          return (
            <div
              key={cellKey}
              className={`cell-events ${hasDup ? "cell-has-pager" : ""}`}
              style={{ gridColumnStart: col, gridRowStart: row, gridRowEnd: row + 1 }}
              onMouseEnter={() => setPaused(cellKey, true)}
              onMouseLeave={() => setPaused(cellKey, false)}
            >
              {/* Tarjeta del grupo activo */}
              <div key={t._virtualKey ?? t.id ?? `${cellKey}-${safeIdx}`} className={`cal-event ${SERVICE_CLASS(t.servicio)}`}>
                <div className="ev-name">{t.nombre}</div>
                <div className="ev-service">{t.servicio?.toUpperCase()}</div>

                {/* 👇 NUEVO: muestra la cantidad si es un lote (más de 1) */}
                {t._count > 1 && (
                  <div className="ev-turnos">Turnos: {t._count}</div>
                )}

                <div className="ev-time">{t.hora}</div>
              </div>

              {/* Paginación entre grupos (si hay más de un grupo en la celda) */}
              {hasDup && (
                <div className="cell-pager" role="group" aria-label="Paginación de turnos">
                  <button className="pg-btn" onClick={goPrev} disabled={safeIdx === 0} aria-label="Anterior">◀</button>

                  <div className="pg-dots">
                    {sorted.map((_, i) => (
                      <button
                        key={i}
                        className={`pg-dot ${i === safeIdx ? "pg-dot-active" : ""}`}
                        onClick={() => setPage(cellKey, i)}
                        aria-label={`Ir al grupo ${i + 1}`}
                      />
                    ))}
                  </div>

                  <button className="pg-btn" onClick={goNext} disabled={safeIdx === sorted.length - 1} aria-label="Siguiente">▶</button>

                  <span className="pg-count">{safeIdx + 1} / {sorted.length}</span>
                </div>
              )}
            </div>
          );
        })}

      </div>

      {/* Leyenda */}

    </section>
  );
}
