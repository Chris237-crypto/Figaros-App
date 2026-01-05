// src/hooks/useTurnos.js
import { useEffect, useState, useCallback } from "react";
import { api } from "../lib/api";

export function useTurnos() {
  const [turnos, setTurnos] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/api/turnos");
      setTurnos(data.items || []);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // ✅ FIX: tomar nTurnos desde el item, no desde nuevos.length
  async function addMany(nuevos) {
    const first = nuevos[0];

    const payload = {
      nombre: first.nombre,
      servicio: first.servicio,
      // si usas "otros", manda el texto; si no, omítelo
      otroServicio: first.servicio === "otros" ? (first.otroServicio || undefined) : undefined,
      fecha: first.fecha,
      hora: first.hora,
      telefono: first.telefono || undefined,
      nTurnos: Number(first.nTurnos ?? first.turno ?? 1), // 👈 aquí el cambio
    };

    await api.post("/api/turnos/batch", payload);
    await fetchAll();
  }

  // (opcional) soporta cambiar N° turnos en edición si tu backend ya lo maneja
  async function update(id, patch) {
    const payload = {
      nombre: patch.nombre,
      servicio: patch.servicio,
      otroServicio: patch.otroServicio,
      fecha: patch.fecha,   // "YYYY-MM-DD"
      hora: patch.hora,     // "HH:MM"
      telefono: patch.telefono,
    };

    // limpia vacíos
    if (payload.otroServicio === "") delete payload.otroServicio;
    if (payload.telefono === "") delete payload.telefono;
    if (!payload.servicio) delete payload.servicio;
    if (!payload.nombre) delete payload.nombre;
    if (!payload.fecha) delete payload.fecha;
    if (!payload.hora) delete payload.hora;

    // 👇 Si el formulario de edición permite cambiar la cantidad:
    if (patch.nTurnos != null || patch.turno != null) {
      payload.nTurnos = Number(patch.nTurnos ?? patch.turno);
    }

    await api.patch(`/api/turnos/${id}`, payload);
    await fetchAll();
  }

  async function remove(id) {
    await api.delete(`/api/turnos/${id}`);
    setTurnos(prev => prev.filter(t => t.id !== id));
  }

  return { turnos, loading, addMany, update, remove, refresh: fetchAll };
}
