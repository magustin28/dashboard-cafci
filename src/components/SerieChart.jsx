import { useId, useState } from "react";
import { numero, fechaCompleta, moneda, porcentaje, colorVariacion } from "../lib/format";

// Gráfico de línea en SVG puro (sin librerías, como el resto del proyecto).
//   compact = true  → sparkline sin ejes ni tooltip, para el panel de detalle.
//   compact = false → gráfico con grilla, ejes (meses en X, valores en Y) y tooltip al pasar el mouse.
const ANCHO = 800;
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

// Mes de una fecha ISO (YYYY-MM-DD) en 3 letras. Se lee el string y NO new Date(): new Date("2026-05-08")
// se interpreta como UTC y en husos negativos (Argentina) el mes se corre al día anterior.
const mesDe = (iso) => MESES[Number(String(iso || "").slice(5, 7)) - 1] || "";

export default function SerieChart({ puntos, moneda: mon = "ARS", compact = false, height = 300 }) {
  const idGrad = useId();
  // Índice del punto bajo el mouse (sólo en el gráfico completo): alimenta el tooltip.
  const [activo, setActivo] = useState(null);

  const lista = puntos || [];
  const n = lista.length;
  if (n < 2) return null;

  const alto = compact ? 44 : height;
  const pad = compact ? { top: 4, right: 2, bottom: 4, left: 2 } : { top: 14, right: 18, bottom: 34, left: 74 };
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

  // Eje X: una referencia por mes (el primer punto de cada mes) + el último punto, que es el valor de
  // hoy. Si el corte del mes final queda a menos de 3 puntos del último, se reemplaza para que las dos
  // etiquetas no se superpongan.
  const ticksX = (() => {
    const t = [];
    let mesPrev = null;
    lista.forEach((p, i) => {
      const mes = String(p.fecha || "").slice(0, 7);
      if (mes !== mesPrev) {
        t.push({ i, fecha: p.fecha });
        mesPrev = mes;
      }
    });
    const ultimo = n - 1;
    if (!t.length || t[t.length - 1].i !== ultimo) {
      if (t.length && ultimo - t[t.length - 1].i < 3) t[t.length - 1] = { i: ultimo, fecha: lista[ultimo].fecha };
      else t.push({ i: ultimo, fecha: lista[ultimo].fecha });
    }
    return t;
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

        {/* Grilla horizontal + etiquetas de valor (eje Y) */}
        {ticksY.map((v, i) => (
          <g key={`y${i}`}>
            <line x1={pad.left} x2={pad.left + w} y1={y(v)} y2={y(v)} className="serie-grid" />
            <text x={pad.left - 8} y={y(v) + 4} className="serie-label" textAnchor="end">
              {numero(v, 2)}
            </text>
          </g>
        ))}

        {/* Grilla vertical + etiquetas de mes (eje X) */}
        {ticksX.map((t) => (
          <g key={`x${t.i}`}>
            <line x1={x(t.i)} x2={x(t.i)} y1={pad.top} y2={base} className="serie-grid serie-grid-v" />
            <text x={x(t.i)} y={alto - 12} className="serie-label" textAnchor="middle">
              {mesDe(t.fecha)}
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
