import { porcentaje } from "../lib/format";

// Torta (donut) en SVG puro, sin librerías, como el resto del proyecto (SerieChart.jsx).
// Recibe las porciones ya agrupadas y coloreadas: [{ nombre, porcentaje, color }].
// El detalle con TODOS los activos vive en la tabla del modal, no acá: el gráfico sólo
// da la forma de la cartera.
//
// El centro muestra el porcentaje de la porción bajo el mouse y su nombre recortado; sin
// mouse, el total de la cartera.
const TAM = 200; // lado del viewBox
const CENTRO = TAM / 2;
const R_EXT = 92;
const R_INT = 56;
// Una vuelta completa no se puede dibujar con un solo arco: el punto inicial y el final
// coinciden y el path queda vacío. Se recorta un pelo (invisible) para que la porción del
// 100% se dibuje igual.
const TOPE = Math.PI * 2 - 0.0001;
const LARGO_NOMBRE = 20;

// Arco de una porción entre dos ángulos (radianes; 0 = arriba y sentido horario).
function arco(desde, hasta) {
  const punto = (r, a) => [CENTRO + r * Math.sin(a), CENTRO - r * Math.cos(a)];
  const barrido = Math.min(hasta - desde, TOPE);
  const fin = desde + barrido;
  const grande = barrido > Math.PI ? 1 : 0;
  const [x1, y1] = punto(R_EXT, desde);
  const [x2, y2] = punto(R_EXT, fin);
  const [x3, y3] = punto(R_INT, fin);
  const [x4, y4] = punto(R_INT, desde);
  const f = (n) => n.toFixed(2);
  return `M${f(x1)} ${f(y1)} A${R_EXT} ${R_EXT} 0 ${grande} 1 ${f(x2)} ${f(y2)} L${f(x3)} ${f(y3)} A${R_INT} ${R_INT} 0 ${grande} 0 ${f(x4)} ${f(y4)} Z`;
}

// Recorta el nombre para que entre en el centro de la torta.
function recortar(texto, largo) {
  const t = String(texto ?? "");
  return t.length > largo ? `${t.slice(0, largo - 1).trimEnd()}…` : t;
}

// Cada porción con su arco ya calculado. Va fuera del componente a propósito: el ángulo se
// acumula en una variable local y mutarla durante el render violaría react-hooks/immutability.
function conArcos(lista, suma) {
  const out = [];
  let angulo = 0;
  for (const p of lista) {
    const inicio = angulo;
    angulo += (p.porcentaje / suma) * Math.PI * 2;
    out.push({ ...p, d: arco(inicio, angulo) });
  }
  return out;
}

export default function CarteraChart({ porciones, activo, onActivo }) {
  const lista = porciones || [];
  const suma = lista.reduce((s, p) => s + p.porcentaje, 0);
  if (!lista.length || suma <= 0) return null;

  const arcos = conArcos(lista, suma);

  const sel = activo != null && lista[activo] ? lista[activo] : null;

  return (
    <svg
      viewBox={`0 0 ${TAM} ${TAM}`}
      className="cartera-chart"
      role="img"
      aria-label={`Composición de cartera: ${lista.length} porciones`}
      onMouseLeave={() => onActivo?.(null)}
    >
      {arcos.map((p, i) => (
        <path
          key={`${p.nombre}-${i}`}
          d={p.d}
          fill={p.color}
          className={`cartera-porcion ${activo === i ? "activa" : ""}`}
          onMouseEnter={() => onActivo?.(i)}
        >
          <title>{`${p.nombre}: ${porcentaje(p.porcentaje, 1, { signo: false })}`}</title>
        </path>
      ))}

      <text x={CENTRO} y={CENTRO - 2} className="cartera-centro-pct" textAnchor="middle">
        {porcentaje(sel ? sel.porcentaje : suma, 1, { signo: false })}
      </text>
      <text x={CENTRO} y={CENTRO + 18} className="cartera-centro-nombre" textAnchor="middle">
        {recortar(sel ? sel.nombre : "Total cartera", LARGO_NOMBRE)}
      </text>
    </svg>
  );
}
