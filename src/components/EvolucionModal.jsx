import { useMemo, useState } from "react";
import { useModalClose } from "../hooks/useModalClose";
import { useSerie } from "../hooks/useSerie";
import SerieChart from "./SerieChart";
import { IconX } from "./Icons";
import { fechaCortaMes, moneda, porcentaje } from "../lib/format";

const RANGOS = [
  { id: "1m", label: "1M", dias: 30 },
  { id: "3m", label: "3M", dias: 90 },
  { id: "6m", label: "6M", dias: 180 },
  { id: "1a", label: "1A", dias: 365 },
  { id: "todo", label: "Todo", dias: null },
];

// Vista de evolución: gráfico de línea del fondo elegido (el detalle de cada fecha va en el tooltip
// del gráfico, no en una tabla). Se abre desde el panel de detalle (FondoPanel) y pide la serie al
// endpoint GET /api/serie/:cafci. El rango se filtra en el cliente (los puntos ya están).
export default function EvolucionModal({ fondo, onClose }) {
  const { closing, requestClose } = useModalClose(onClose);
  const { serie, loading, error, recargar } = useSerie(fondo?.cafci);
  const [rango, setRango] = useState("1a");

  const todos = useMemo(() => serie?.puntos || [], [serie]);

  const puntos = useMemo(() => {
    const r = RANGOS.find((x) => x.id === rango);
    if (!r || r.dias === null || todos.length === 0) return todos;
    const ultimo = new Date(todos[todos.length - 1].fecha);
    const desde = new Date(ultimo);
    desde.setDate(desde.getDate() - r.dias);
    return todos.filter((p) => new Date(p.fecha) >= desde);
  }, [todos, rango]);

  const total = puntos.length >= 2 ? ((puntos[puntos.length - 1].valor - puntos[0].valor) / puntos[0].valor) * 100 : null;
  const mon = serie?.moneda || fondo?.moneda || "ARS";

  // Resumen del rango que se está mostrando: último valor, máximo y mínimo (cada uno con su fecha).
  const stats = useMemo(() => {
    if (puntos.length < 2) return null;
    let maxP = puntos[0];
    let minP = puntos[0];
    for (const p of puntos) {
      if (p.valor > maxP.valor) maxP = p;
      if (p.valor < minP.valor) minP = p;
    }
    return { ultimo: puntos[puntos.length - 1], max: maxP, min: minP };
  }, [puntos]);

  return (
    <div className={`modal-overlay ${closing ? "closing" : ""}`} onClick={requestClose}>
      <div className="modal modal-wide serie-modal" onClick={(e) => e.stopPropagation()}>
        <div className="serie-head">
          <div>
            <div className="serie-title">Evolución del valor de la cuotaparte</div>
            <div className="serie-sub">
              {serie?.fondo || fondo?.fondo || "—"}
              {serie?.cafci ? ` · CAFCI ${serie.cafci}` : ""}
              {total !== null ? ` · ${porcentaje(total, 2)} en el rango` : ""}
            </div>
          </div>
          <button className="serie-close" onClick={requestClose} aria-label="Cerrar">
            <IconX size={16} />
          </button>
        </div>

        <div className="serie-rangos">
          {RANGOS.map((r) => (
            <button key={r.id} className={`serie-rango ${rango === r.id ? "active" : ""}`} onClick={() => setRango(r.id)}>
              {r.label}
            </button>
          ))}
        </div>

        {loading && (
          <div className="serie-estado serie-cargando" role="status" aria-live="polite">
            <span className="spinner" aria-hidden="true" />
            <span>Cargando la serie…</span>
          </div>
        )}
        {!loading && error && (
          <div className="serie-estado">
            No se pudo cargar la serie ({error.message}).
            <div>
              <button type="button" className="serie-rango" onClick={recargar}>
                Reintentar
              </button>
            </div>
          </div>
        )}
        {!loading && !error && puntos.length < 2 && <div className="serie-estado">No hay suficientes datos para este rango.</div>}

        {!loading && !error && stats && (
          <>
            <SerieChart puntos={puntos} moneda={mon} height={300} />
            <div className="serie-stats">
              {[
                { label: "Último valor", p: stats.ultimo },
                { label: "Máximo", p: stats.max },
                { label: "Mínimo", p: stats.min },
              ].map((s) => (
                <div className="serie-stat" key={s.label}>
                  <div className="serie-stat-label">{s.label}</div>
                  <div className="serie-stat-val">{moneda(s.p.valor, mon, { dec: 4 })}</div>
                  <div className="serie-stat-fecha">({fechaCortaMes(s.p.fecha)})</div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
