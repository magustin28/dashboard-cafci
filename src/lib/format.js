// ── Formato de números, moneda y fechas ──────────────────────────────────────────────────────
// Estas funciones estaban repetidas (con diferencias mínimas) en HistorialModal, InformeModal,
// FondoPanel, PortfolioTab, FondosTable y TopTab. Centralizarlas evita que el mismo dato se vea
// distinto según la pantalla.

export const VERDE = "#059669"; // verde único de la app (el --accent2 del tema)
export const ROJO = "#dc2626";

/** Símbolo de la moneda con espacio final: las tablas muestran "$ 1.234,56" / "U$S 1.234,56". */
export function simboloMoneda(mon) {
  return mon === "ARS" ? "$ " : "U$S ";
}

/**
 * Nombre largo de la moneda, el mismo que mostraba la lista de los modales: "ARS — Pesos".
 * Los campos de Moneda quedaron fijos (la moneda la define el fondo), pero se sigue mostrando el
 * nombre largo en vez del código suelto. El código ARS/USD/USB es el que va en los datos.
 */
export function nombreMoneda(mon) {
  const nombres = { ARS: "ARS — Pesos", USD: "USD — Dólar", USB: "USB — Dólar Billete" };
  return nombres[mon] || mon || "—";
}

/** Número con separador de miles es-AR. Sin valor o no numérico → "—". */
export function numero(v, minDec = 2, maxDec = minDec) {
  if (v === null || v === undefined || v === "") return "—";
  const n = typeof v === "number" ? v : parseFloat(v);
  if (isNaN(n)) return "—";
  return n.toLocaleString("es-AR", { minimumFractionDigits: minDec, maximumFractionDigits: maxDec });
}

/** Cuotapartes: 4 decimales fijos. */
export const cuotapartes = (v) => numero(v, 4, 4);

/** Precio de una cuotaparte: de 4 a 6 decimales (los fondos publican hasta 6). */
export const precioCuotaparte = (v) => numero(v, 4, 6);

/**
 * Importe con símbolo de moneda. Por defecto usa el valor absoluto y sin signo, que es como lo
 * muestran las tablas; `signo` antepone + / − (el cero queda sin signo) y `dec` fija los decimales
 * (4 en el panel de detalle, donde se muestran valores de cuotaparte).
 */
export function moneda(v, mon, { absoluto = true, signo = false, dec = 2 } = {}) {
  if (v === null || v === undefined || v === "") return "—";
  const n = typeof v === "number" ? v : parseFloat(v);
  if (isNaN(n)) return "—";
  const marca = signo && n !== 0 ? (n > 0 ? "+" : "-") : "";
  const valor = absoluto ? Math.abs(n) : n;
  return marca + simboloMoneda(mon) + valor.toLocaleString("es-AR", { minimumFractionDigits: dec, maximumFractionDigits: dec });
}

/**
 * Porcentaje con decimales fijos y signo + si es positivo. `agrupado` usa el separador de miles
 * es-AR (lo usa el panel de detalle); las tablas van sin agrupar para que la columna quede alineada.
 */
export function porcentaje(v, dec = 2, { signo = true, agrupado = false } = {}) {
  if (v === null || v === undefined || v === "") return "—";
  const n = typeof v === "number" ? v : parseFloat(v);
  if (isNaN(n)) return "—";
  const texto = agrupado ? n.toLocaleString("es-AR", { minimumFractionDigits: dec, maximumFractionDigits: dec }) : n.toFixed(dec);
  return (signo && n > 0 ? "+" : "") + texto + "%";
}

/**
 * Tolerancia para comparar valores que se muestran con `dec` decimales: media unidad del último
 * decimal. Por debajo de eso dos números se IMPRIMEN igual, así que la diferencia es ruido de coma
 * flotante: el mismo número calculado por dos caminos distintos queda a 1 ULP de distancia (una
 * posición cargada al valor exacto del día daba un "rendimiento" de 1,86e-14 y se pintaba verde).
 */
function tolerancia(dec = 2) {
  return 0.5 * Math.pow(10, -dec);
}

/**
 * Signo de `v` tolerando ese ruido: -1, 0 o 1. `dec` es la cantidad de decimales con la que se
 * muestra el valor, de donde sale la tolerancia. Un 0 quiere decir "se imprime igual a cero": no
 * lleva color ni signo +/−.
 */
export function signoDe(v, dec = 2) {
  const n = typeof v === "number" ? v : parseFloat(v);
  if (isNaN(n)) return 0;
  const tol = tolerancia(dec);
  if (n > tol) return 1;
  if (n < -tol) return -1;
  return 0;
}

/** Clase CSS de color según el signo: "pos", "neg" o "zero" (ver table.css). */
export function claseSigno(v, dec = 2) {
  const s = signoDe(v, dec);
  return s > 0 ? "pos" : s < 0 ? "neg" : "zero";
}

/** Redondea a `dec` decimales (2 por defecto): la precisión con la que se muestran los valores. */
export function redondear(v, dec = 2) {
  if (v === null || v === undefined || isNaN(v)) return v;
  const f = Math.pow(10, dec);
  return Math.round(v * f) / f;
}

/** Color de texto para una variación: verde desde 0, rojo si es negativa. */
export function colorVariacion(v) {
  const n = typeof v === "number" ? v : parseFloat(v);
  if (isNaN(n)) return undefined;
  return n >= 0 ? VERDE : ROJO;
}

/** "2026-10-26" → "26/10/26". Si no es ISO, devuelve el valor tal cual. */
export function fechaCorta(iso) {
  const [y, m, d] = String(iso || "").split("-");
  return d ? `${d}/${m}/${y.slice(2)}` : iso || "";
}

/** ISO (2026-10-26) o DD/MM/AA o DD/MM/AAAA → "DD/MM/AAAA". */
export function fechaCompleta(valor) {
  if (!valor) return "—";
  const v = String(valor);
  if (v.includes("-")) {
    const [y, m, d] = v.split("-");
    return `${d}/${m}/${y}`;
  }
  const p = v.split("/");
  if (p.length === 3) {
    const anio = p[2].length === 2 ? "20" + p[2] : p[2];
    return `${p[0]}/${p[1]}/${anio}`;
  }
  return v;
}

/** Fecha de hoy como "DD/MM/AAAA". */
export function hoyCompleta() {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${d.getFullYear()}`;
}

/** Meses abreviados con inicial mayúscula, para las etiquetas compactas del gráfico. */
const MESES_ABREV = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

/** "2026-11-27" → "27-Nov-26". Para el resumen del gráfico (fecha corta y legible). */
export function fechaCortaMes(iso) {
  const [y, m, d] = String(iso || "").split("-");
  if (!d) return iso || "";
  const mes = MESES_ABREV[Number(m) - 1] || m;
  return `${d}-${mes}-${y.slice(2)}`;
}
