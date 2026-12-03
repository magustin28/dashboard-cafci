import { useMemo, useState } from "react";
import { useModalClose } from "../hooks/useModalClose";
import { useCartera } from "../hooks/useCartera";
import { agruparCartera, colorCartera, COLOR_OTROS } from "../lib/cartera";
import { fechaCompleta, porcentaje } from "../lib/format";
import CarteraChart from "./CarteraChart";
import { IconX } from "./Icons";

// Cuántos activos tienen porción propia en la torta. El resto se agrupa en "Otros": una
// cartera de 20+ activos (plazos fijos, cauciones y cuentas corrientes de distintos bancos)
// da una torta ilegible y la paleta se repite. La tabla de abajo muestra TODOS igual.
const MAX_PORCIONES = 10;

// Vista de la composición de cartera del fondo. Se abre SÓLO desde el panel de detalle
// (FondoPanel): el dato no está en la planilla, la API lo baja a demanda de la ficha
// pública de CAFCI (GET /api/cartera/:cafci), así que no tiene sentido ofrecerlo en la tabla.
export default function CarteraModal({ fondo, onClose }) {
  const { closing, requestClose } = useModalClose(onClose);
  const { cartera, loading, error, sinDatos, recargar } = useCartera(fondo?.cafci);
  // Índice de la porción activa: la marca el mouse sobre la torta o sobre una fila de la tabla.
  const [activo, setActivo] = useState(null);

  const { principales, otros, detalle } = useMemo(() => agruparCartera(cartera?.items, MAX_PORCIONES), [cartera]);

  // Porciones de la torta: las principales con su color y, si hay cola, "Otros" en gris.
  const porciones = useMemo(
    () => [...principales.map((it, i) => ({ ...it, color: colorCartera(i) })), ...(otros ? [{ ...otros, color: COLOR_OTROS }] : [])],
    [principales, otros],
  );

  // Porción que le toca a la fila `i`. Las filas agrupadas en "Otros" apuntan todas a la
  // última porción, así el resaltado funciona en los dos sentidos (torta ↔ tabla).
  const porcionDe = (i) => Math.min(i, principales.length);
  const colorDeFila = (it, i) => (it.agrupado ? COLOR_OTROS : colorCartera(i));

  const maxPct = detalle.length ? detalle[0].porcentaje : 0;
  const totalPct = detalle.reduce((s, it) => s + it.porcentaje, 0);

  return (
    <div className={`modal-overlay ${closing ? "closing" : ""}`} onClick={requestClose}>
      <div className="modal modal-wide cartera-modal" onClick={(e) => e.stopPropagation()}>
        <div className="serie-head">
          <div>
            <div className="serie-title">Composición de cartera</div>
            <div className="serie-sub">
              {fondo?.fondo || "—"}
              {fondo?.cafci ? ` · CAFCI ${fondo.cafci}` : ""}
              {cartera?.fecha ? ` · Valores al ${fechaCompleta(cartera.fecha)}` : ""}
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

        {!loading && !error && (sinDatos || !detalle.length) && (
          <div className="serie-estado">Este fondo no publica la composición de su cartera.</div>
        )}

        {!loading && !error && detalle.length > 0 && (
          <div className="cartera-body">
            <div className="cartera-grafico">
              <CarteraChart porciones={porciones} activo={activo} onActivo={setActivo} />
            </div>

            <div className="cartera-detalle">
              <div className="cartera-tabla-head">
                <span>Activo</span>
                <span>%</span>
              </div>

              <div className="cartera-tabla">
                {detalle.map((it, i) => (
                  <div
                    key={`${it.nombre}-${i}`}
                    className={`cartera-fila ${it.agrupado ? "agrupado" : ""} ${activo === porcionDe(i) ? "activa" : ""}`}
                    onMouseEnter={() => setActivo(porcionDe(i))}
                    onMouseLeave={() => setActivo(null)}
                  >
                    <span className="cartera-dot" style={{ background: colorDeFila(it, i) }} />
                    <span className="cartera-nombre" title={it.nombre}>
                      {it.nombre}
                    </span>
                    <span className="cartera-pct">{porcentaje(it.porcentaje, 1, { signo: false })}</span>
                    <span className="cartera-barra" aria-hidden="true">
                      <span style={{ width: `${maxPct ? (it.porcentaje / maxPct) * 100 : 0}%`, background: colorDeFila(it, i) }} />
                    </span>
                  </div>
                ))}
              </div>

              <div className="cartera-total">
                <span>Total</span>
                <span>{porcentaje(totalPct, 1, { signo: false })}</span>
              </div>

              {otros && <div className="cartera-nota">Los {otros.cantidad} activos en gris se agrupan en «Otros» dentro del gráfico.</div>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
