// ── Composición de cartera: helpers puros (sin React) ────────────────────────────────────────
// La API devuelve { cafci, fecha, items: [{ nombre, porcentaje }], total, porcentajeTotal }.
// Acá viven el agrupado del gráfico y la paleta de colores: el componente queda sólo con el
// render y esto se testea con node --test (misma idea que el resto de src/lib, ver decisión 8
// de docs/decisiones.md).

/**
 * Colores de las porciones, en orden. Elegidos para que dos porciones vecinas no se parezcan
 * y todos se lean sobre el fondo blanco del modal. Si hay más porciones que colores, cicla.
 */
export const PALETA = [
  "#2563eb",
  "#059669",
  "#d97706",
  "#dc2626",
  "#7c3aed",
  "#0891b2",
  "#be185d",
  "#65a30d",
  "#ea580c",
  "#4f46e5",
  "#0d9488",
  "#a16207",
];

/** Color de la porción `i`. Cicla si hay más porciones que colores (acepta negativos). */
export function colorCartera(i) {
  const n = PALETA.length;
  return PALETA[((Number(i) % n) + n) % n];
}

/**
 * Color de la porción "Otros" y de las filas de la tabla que el gráfico agrupa ahí:
 * gris, para que se lea de un vistazo qué activos no tienen porción propia.
 */
export const COLOR_OTROS = "#a3a3a3";

/** Redondea a 2 decimales (los porcentajes que publica CAFCI traen 1). */
export function redondear2(n) {
  return Math.round(Number(n) * 100) / 100;
}

/**
 * Ítems usables: con nombre y con porcentaje numérico. La API ya los filtra, pero el
 * dashboard no debe romperse si llega algo raro (ni mostrar filas vacías).
 */
export function itemsValidos(items) {
  return (items || [])
    .filter((it) => it && typeof it.nombre === "string" && it.nombre.trim() && Number.isFinite(Number(it.porcentaje)))
    .map((it) => ({ nombre: it.nombre.trim(), porcentaje: Number(it.porcentaje) }));
}

/**
 * Prepara la cartera para la vista.
 *
 * Por qué se agrupa: CAFCI publica carteras de hasta ~25 activos (muchos son plazos fijos,
 * cauciones y cuentas corrientes de distintos bancos). Una torta de 25 porciones es ilegible
 * y la paleta se repite, así que el gráfico muestra los `max` primeros y suma el resto en
 * "Otros". La tabla, en cambio, muestra TODO el detalle (`detalle`), marcando con
 * `agrupado: true` los activos que el gráfico metió en "Otros".
 *
 * Los ítems ya vienen ordenados de mayor a menor (así los manda CAFCI) y se respeta ese orden.
 */
export function agruparCartera(items, max = 10) {
  const lista = itemsValidos(items);
  const tope = Number.isInteger(max) && max > 0 ? max : lista.length;

  const principales = lista.slice(0, tope);
  const cola = lista.slice(tope);
  const otros = cola.length
    ? { nombre: `Otros (${cola.length})`, porcentaje: redondear2(cola.reduce((s, it) => s + it.porcentaje, 0)), cantidad: cola.length }
    : null;

  return {
    lista,
    principales,
    otros,
    detalle: lista.map((it, i) => ({ ...it, agrupado: i >= tope })),
  };
}
