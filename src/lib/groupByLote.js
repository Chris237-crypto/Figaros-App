// src/lib/groupByLote.js
export function groupByLote(turnos = []) {
  const map = new Map();
  for (const t of turnos) {
    const key = t.grupoId || `${t.fecha}|${t.hora}|${t.nombre}`;
    let acc = map.get(key);
    if (!acc) acc = { ...t, _count: 0, _ids: [] };
    acc._count += 1;
    acc._ids.push(t.id);

    const curIdx = typeof acc.turnoIndex === "number" ? acc.turnoIndex : Infinity;
    const nextIdx = typeof t.turnoIndex === "number" ? t.turnoIndex : Infinity;
    if (nextIdx < curIdx) acc = { ...t, _count: acc._count, _ids: acc._ids };
    map.set(key, acc);
  }
  return Array.from(map.values()).sort((a, b) => {
    const d = a.fecha.localeCompare(b.fecha);
    if (d) return d;
    const h = a.hora.localeCompare(b.hora);
    if (h) return h;
    return String(a.nombre || "").localeCompare(String(b.nombre || ""));
  });
}
