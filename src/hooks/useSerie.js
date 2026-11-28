import { useEffect, useState } from "react";
import { API_BASE } from "../lib/utils";

// Trae la serie histórica de un fondo desde GET /api/serie/:cafci.
// Devuelve { serie, loading, error }. Si cambia el cafci, descarta el fetch anterior.
// La serie llega como { cafci, fondo, moneda, puntos: [{ fecha, valor }], desde, hasta }.
//
// Reintenta ante fallas TRANSITORIAS: la RPC que arma la serie recorre el JSONB de todas
// las planillas, así que en frío puede cortar por statement_timeout y la API responde 503.
// El segundo intento entra tibio (la caché de Postgres ya tiene las páginas). Los 4xx no
// se reintentan: un 404 (fondo sin datos) es definitivo.
const MAX = 3;
const TIMEOUT_MS = 60 * 1000; // el primer llamado en frío puede tardar decenas de segundos

export function useSerie(cafci) {
  const [serie, setSerie] = useState(null);
  // loading arranca en true si hay cafci: evita el flash de "sin datos" antes de la microtask.
  const [loading, setLoading] = useState(!!cafci);
  const [error, setError] = useState(null);
  // Cambia para forzar un intento nuevo (botón "Reintentar" del modal).
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    if (!cafci) return;

    let cancelado = false;

    // El reset va en una microtask: la regla react-hooks/set-state-in-effect no permite
    // setState síncrono en el cuerpo del effect (dispara renders en cascada).
    queueMicrotask(() => {
      if (cancelado) return;
      setLoading(true);
      setError(null);
      setSerie(null);
    });

    (async () => {
      for (let n = 1; n <= MAX; n++) {
        try {
          // Timeout: sin esto, si el servidor se cuelga el intento queda esperando el
          // timeout del navegador (puede pasar de los 5 min).
          const res = await fetch(`${API_BASE}/api/serie/${cafci}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
          // 4xx (salvo 429, que sí es transitorio): no tiene sentido reintentar.
          if (res.status >= 400 && res.status < 500 && res.status !== 429) {
            throw Object.assign(new Error(`HTTP ${res.status}`), { definitivo: true });
          }
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();
          if (cancelado) return;
          setSerie(data);
          setLoading(false);
          return;
        } catch (err) {
          if (cancelado) return;
          // Timeout del fetch (TimeoutError) → mensaje entendible, no "signal timed out".
          const msg = err.name === "TimeoutError" ? "La consulta tardó demasiado. Probá de nuevo." : err.message;
          if (n === MAX || err.definitivo) {
            setError(new Error(msg));
            setLoading(false);
            return;
          }
          await new Promise((r) => setTimeout(r, 1000 * n));
          if (cancelado) return;
        }
      }
    })();

    return () => {
      cancelado = true;
    };
  }, [cafci, intento]);

  return { serie, loading, error, recargar: () => setIntento((n) => n + 1) };
}
