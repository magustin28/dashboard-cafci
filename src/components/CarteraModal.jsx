import { useMemo, useState } from "react";
import { useModalClose } from "../hooks/useModalClose";
import { useCartera } from "../hooks/useCartera";
import { colorCartera, itemsValidos } from "../lib/cartera";
import { fechaCompleta, porcentaje } from "../lib/format";
import CarteraChart from "./CarteraChart";
import { IconX } from "./Icons";

// Vista de la composición de cartera del fondo. Se abre SÓLO desde el panel de detalle
// (FondoPanel): el dato no está en la planilla, la API lo baja a demanda de la ficha pública
// de CAFCI (GET /api/cartera/:cafci), así que no tiene sentido ofrecerlo en la tabla.
//
// La torta muestra TODAS las porciones (sin agrupar) y la lista va en dos columnas para que una
// cartera de 20+ activos entre sin scroll vertical.
export default function CarteraModal({ fondo, onClose }) {
  const { closing, requestClose } = useModalClose(onClose);
  const { cartera, loading, error, sinDatos, recargar } = useCartera(fondo?.cafci);
  // Índice de la porción activa: la marca el mouse sobre la torta o sobre una fila de la lista.
  const [activo, setActivo] = useState(null);

  const items = useMemo(() => itemsValidos(cartera?.items), [cartera]);
  // Porciones de la torta: los mismos activos, en el mismo orden, cada uno con su color.
  const porciones = useMemo(() => items.map((it, i) => ({ ...it, color: colorCartera(i) })), [items]);

  // La barra de cada fila se mide contra el activo más grande (el primero).
  const maxPct = items.length ? items[0].porcentaje : 0;
  const totalPct = items.reduce((s, it) => s + it.porcentaje, 0);
  const fecha = cartera?.fecha ? fechaCompleta(cartera.fecha) : null;

  return (
    <div className={`modal-overlay ${closing ? "closing" : ""}`} onClick={requestClose}>
      <div className="modal modal-wide cartera-modal" onClick={(e) => e.stopPropagation()}>
        <div className="serie-head">
          <div>
            <div className="serie-title">Composición de cartera{fecha ? `. Valores al ${fecha}` : ""}</div>
            <div className="serie-sub">
              {fondo?.fondo || "—"}
              {fondo?.cafci ? ` · CAFCI ${fondo.cafci}` : ""}
            </div>
          </div>
          <button className="serie-close" onClick={requestClose} aria-label="Cerrar">
            <IconX size={16} />
          </button>
        </div>

        {loading && (
          <div className="serie-estado serie-cargando" role="status" aria-live="polite">
            <span className="spinner" aria-hidden="true" />
            <span>Buscando la composición de cartera…</span>
          </div>
        )}

        {!loading && error && (
          <div className="serie-estado">
            No se pudo cargar la composición de cartera ({error.message}).
            <div>
              <button type="button" className="serie-rango" onClick={recargar}>
                Reintentar
              </button>
            </div>
          </div>
        )}

        {!loading && !error && (sinDatos || !items.length) && <div className="serie-estado">Este fondo no publica la composición de su cartera.</div>}

        {!loading && !error && items.length > 0 && (
          <div className="cartera-body">
            <div className="cartera-grafico">
              <CarteraChart porciones={porciones} activo={activo} onActivo={setActivo} />
            </div>

            <div className="cartera-detalle">
              <div className="cartera-tabla-head">Activos</div>

              <div className="cartera-tabla">
                {items.map((it, i) => (
                  <div
                    key={`${it.nombre}-${i}`}
                    className={`cartera-fila ${activo === i ? "activa" : ""}`}
                    onMouseEnter={() => setActivo(i)}
                    onMouseLeave={() => setActivo(null)}
                  >
                    <span className="cartera-dot" style={{ background: colorCartera(i) }} />
                    <span className="cartera-nombre" title={it.nombre}>
                      {it.nombre}
                    </span>
                    <span className="cartera-pct">{porcentaje(it.porcentaje, 1, { signo: false })}</span>
                    <span className="cartera-barra" aria-hidden="true">
                      <span style={{ width: `${maxPct ? (it.porcentaje / maxPct) * 100 : 0}%`, background: colorCartera(i) }} />
                    </span>
                  </div>
                ))}
              </div>

              <div className="cartera-total">
                <span>Total</span>
                <span>{porcentaje(totalPct, 1, { signo: false })}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
