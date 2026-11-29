import { useId, useState } from "react";
import { numero, fechaCorta, fechaCompleta, moneda, porcentaje, colorVariacion } from "../lib/format";

// Gráfico de línea en SVG puro (sin librerías, como el resto del proyecto).
//   compact = true  → sparkline sin ejes ni tooltip, para el panel de detalle.
//   compact = false → gráfico con grilla, ejes (meses en X, valores en Y) y tooltip al pasar el mouse.
const ANCHO = 800;

export default function SerieChart({ puntos, moneda: mon = "ARS", compact = false, height = 300 }) {
  const idGrad = useId();
  // Índice del punto bajo el mouse (sólo en el gráfico completo): alimenta el tooltip.
  const [activo, setActivo] = useState(null);

  const lista = puntos || [];
  const n = lista.length;
  if (n < 2) return null;

  const alto = compact ? 44 : height;
  // El padding izquierdo (98) deja aire para las dos cosas que viven a la izquierda del área: las
  // etiquetas de valor del eje Y y, más afuera, el título rotado "Valor Cuotaparte (1.000 und)".
  const pad = compact ? { top: 4, right: 2, bottom: 4, left: 2 } : { top: 14, right: 18, bottom: 34, left: 98 };
  const w = ANCHO - pad.left - pad.right;
  const h = alto - pad.top - pad.bottom;

  const valores = lista.map((p) => p.valor);
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const rango = max - min || 1;

  const x = (i) => pad.left + (i / (n - 1)) * w;
  const y = (v) => pad.top + h - ((v - min) / rango) * h;

  const linea = lista.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(2)},${y(p.valor).toFixed(2)}`).join(" ");
  const base = pad.top + h;
  const area = `${linea} L${x(n - 1).toFixed(2)},${base} L${x(0).toFixed(2)},${base} Z`;

  // Verde si el último valor está por encima del primero; rojo si está por debajo.
  const sube = lista[n - 1].valor >= lista[0].valor;
  const color = sube ? "var(--accent2)" : "var(--red)";

  // Variación de un punto contra el ANTERIOR de la serie dibujada (la del primero es null).
  const variacion = (i) => {
    if (i <= 0) return null;
    const prev = lista[i - 1].valor;
    return prev ? ((lista[i].valor - prev) / prev) * 100 : null;
  };

  const gradiente = (
    <defs>
      <linearGradient id={idGrad} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={color} stopOpacity="0.26" />
        <stop offset="100%" stopColor={color} stopOpacity="0" />
      </linearGradient>
    </defs>
  );

  // ── Sparkline (panel de detalle): sin ejes ni tooltip ──
  if (compact) {
    return (
      <svg
        viewBox={`0 0 ${ANCHO} ${alto}`}
        className="serie-chart compact"
        role="img"
        aria-label={`Evolución del valor de la cuotaparte (${n} puntos)`}
        preserveAspectRatio="none"
      >
        {gradiente}
        <path d={area} fill={`url(#${idGrad})`} />
        <path d={linea} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
    );
  }

  // ── Gráfico completo: grilla + ejes + tooltip ──
  // Eje Y: 5 referencias (mínimo, 3 intermedias y máximo).
  const ticksY = Array.from({ length: 5 }, (_, i) => min + (rango * i) / 4);

  // Eje X: 6 referencias EQUIESPACIADAS (siempre incluye el primero y el último). Es más parejo que
  // el corte por mes cuando el rango es corto (1M/3M), donde puede haber un solo mes.
  const ticksX = (() => {
    const objetivo = Math.min(6, n);
    if (objetivo < 2) return [{ i: 0, fecha: lista[0].fecha }];
    const idx = new Set();
    for (let k = 0; k < objetivo; k++) idx.add(Math.round((k * (n - 1)) / (objetivo - 1)));
    return [...idx].sort((a, b) => a - b).map((i) => ({ i, fecha: lista[i].fecha }));
  })();

  // El mouse se traduce a coordenadas del viewBox (el SVG escala) y se elige el punto más cercano en
  // X: así el tooltip "pega" en la fecha aunque el puntero pase entre dos puntos.
  const onMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const px = ((e.clientX - rect.left) / rect.width) * ANCHO;
    let mejor = 0;
    let dist = Infinity;
    for (let i = 0; i < n; i++) {
      const d = Math.abs(x(i) - px);
      if (d < dist) {
        dist = d;
        mejor = i;
      }
    }
    setActivo(mejor);
  };

  const p = activo != null ? lista[activo] : null;
  const varP = p ? variacion(activo) : null;

  return (
    <div className="serie-chart-wrap" onMouseMove={onMove} onMouseLeave={() => setActivo(null)}>
      <svg
        viewBox={`0 0 ${ANCHO} ${alto}`}
        className="serie-chart"
        role="img"
        aria-label={`Evolución del valor de la cuotaparte (${n} puntos)`}
        preserveAspectRatio="xMidYMid meet"
      >
        {gradiente}

        {/* Grilla horizontal + etiquetas de valor (eje Y). Van un punto más chicas que las del eje X
            (.serie-label-y) para que los valores largos no choquen con el título rotado. */}
        {ticksY.map((v, i) => (
          <g key={`y${i}`}>
            <line x1={pad.left} x2={pad.left + w} y1={y(v)} y2={y(v)} className="serie-grid" />
            <text x={pad.left - 8} y={y(v) + 3.5} className="serie-label serie-label-y" textAnchor="end">
              {numero(v, 2)}
            </text>
          </g>
        ))}

        {/* Título del eje Y, rotado: CAFCI publica el valor de la cuotaparte por 1.000 unidades. */}
        <text className="serie-label serie-label-titulo" transform="rotate(-90)" x={-(pad.top + h / 2)} y={13} textAnchor="middle">
          Valor Cuotaparte (1.000 und)
        </text>

        {/* Grilla vertical + etiquetas de fecha (eje X) */}
        {ticksX.map((t, k) => (
          <g key={`x${t.i}`}>
            <line x1={x(t.i)} x2={x(t.i)} y1={pad.top} y2={base} className="serie-grid serie-grid-v" />
            {/* La primera y la última se anclan a su borde (start/end): centradas, la última fecha se
                salía del viewBox y se veía cortada ("27/11/2" en vez de "27/11/26"). */}
            <text
              x={x(t.i)}
              y={alto - 12}
              className="serie-label serie-label-x"
              textAnchor={k === 0 ? "start" : k === ticksX.length - 1 ? "end" : "middle"}
            >
              {fechaCorta(t.fecha)}
            </text>
          </g>
        ))}

        <path d={area} fill={`url(#${idGrad})`} />
        <path d={linea} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />

        {/* Punto activo: guía vertical punteada + círculo sobre la línea */}
        {p && (
          <>
            <line x1={x(activo)} x2={x(activo)} y1={pad.top} y2={base} className="serie-guia" />
            <circle cx={x(activo)} cy={y(p.valor)} r={4} fill={color} stroke="var(--card)" strokeWidth={1.5} />
          </>
        )}
      </svg>

      {p && (
        <div
          className="serie-tip"
          style={{
            left: `${Math.min(94, Math.max(6, (x(activo) / ANCHO) * 100))}%`,
            top: `${(y(p.valor) / alto) * 100}%`,
            transform: `translate(-50%, ${y(p.valor) > pad.top + h * 0.35 ? "-115%" : "15%"})`,
          }}
        >
          <div className="serie-tip-fecha">{fechaCompleta(p.fecha)}</div>
          <div className="serie-tip-valor">{moneda(p.valor, mon, { dec: 4 })}</div>
          <div className="serie-tip-var" style={{ color: colorVariacion(varP) }}>
            {varP === null ? "—" : porcentaje(varP, 2)}
          </div>
        </div>
      )}
    </div>
  );
}
