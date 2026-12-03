import { useEffect, useState } from "react";
import { API_BASE } from "../lib/utils";

// Trae la composición de cartera de un fondo desde GET /api/cartera/:cafci.
// Devuelve { cartera, loading, error, sinDatos, recargar }. Si cambia el cafci, descarta
// el fetch anterior.
// La cartera llega como { cafci, fecha, items: [{ nombre, porcentaje }], total, porcentajeTotal }.
//
// La API la baja de la ficha pública de CAFCI la PRIMERA vez que se pide (después la sirve de
// su caché), así que el primer pedido de un fondo puede tardar unos cientos de ms — y bastante
// más si Render está arrancando. De ahí el timeout largo y los reintentos.
//
// 404 NO es un error: significa que el fondo no está en el catálogo de CAFCI o que no publica
// la composición. Se informa aparte (`sinDatos`) para mostrarlo como estado normal, sin botón
// de reintentar, y no se reintenta (un 404 es definitivo).
const MAX = 3;
const TIMEOUT_MS = 60 * 1000; // el cold start de Render puede tardar decenas de segundos

export function useCartera(cafci) {
  const [cartera, setCartera] = useState(null);
  // loading arranca en true si hay cafci: evita el flash de "sin datos" antes de la microtask.
  const [loading, setLoading] = useState(!!cafci);
  const [error, setError] = useState(null);
  const [sinDatos, setSinDatos] = useState(false);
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
      setSinDatos(false);
      setCartera(null);
    });

    (async () => {
      for (let n = 1; n <= MAX; n++) {
        try {
          // Timeout: sin esto, si el servidor se cuelga el intento queda esperando el
          // timeout del navegador (puede pasar de los 5 min).
          const res = await fetch(`${API_BASE}/api/cartera/${cafci}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });

          // 404: el fondo no tiene cartera publicada. Es un estado válido, no un fallo.
          if (res.status === 404) {
            if (cancelado) return;
            setSinDatos(true);
            setLoading(false);
            return;
          }
          // Los demás 4xx no se reintentan (salvo 429, que sí es transitorio).
          if (res.status >= 400 && res.status < 500 && res.status !== 429) {
            throw Object.assign(new Error(`HTTP ${res.status}`), { definitivo: true });
          }
          if (!res.ok) throw new Error(`HTTP ${res.status}`);

          const data = await res.json();
          if (cancelado) return;
          setCartera(data);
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

  return { cartera, loading, error, sinDatos, recargar: () => setIntento((n) => n + 1) };
}
