// ── Composición de cartera: helpers puros (sin React) ────────────────────────────────────────
// La API devuelve { cafci, fecha, items: [{ nombre, porcentaje }], total, porcentajeTotal }.
// Acá viven la paleta y el filtrado de los ítems: el componente queda sólo con el render y esto
// se testea con node --test (misma idea que el resto de src/lib, ver decisión 8 de
// docs/decisiones.md).

/**
 * Colores de las porciones, en orden. Elegidos para que dos porciones vecinas no se parezcan y
 * todos se lean sobre el fondo blanco del modal.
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

/** Mezcla un color hex con blanco: `parte` = 0 devuelve el color tal cual y 1, blanco puro. */
function aclarar(hex, parte) {
  const n = parseInt(hex.slice(1), 16);
  const mezcla = (c) => Math.round(c + (255 - c) * parte);
  return `rgb(${mezcla((n >> 16) & 255)}, ${mezcla((n >> 8) & 255)}, ${mezcla(n & 255)})`;
}

/**
 * Color de la porción `i`.
 *
 * La paleta tiene 12 colores y CAFCI publica carteras de hasta ~25 activos (plazos fijos,
 * cauciones y cuentas corrientes de distintos bancos). Repetir el color tal cual haría que dos
 * porciones distintas se vieran iguales, así que cada vuelta a la paleta ACLARA el tono: la
 * porción 13 no se confunde con la 1. El aclarado tiende a 0,62 sin llegar nunca (así cada
 * vuelta da un tono distinto) y no pasa de ahí porque más claro se perdería sobre la tarjeta.
 */
export function colorCartera(i) {
  const n = PALETA.length;
  const k = Number(i);
  const pos = Number.isFinite(k) ? k : 0;
  const indice = ((pos % n) + n) % n; // el doble módulo tolera índices negativos
  const vuelta = Math.floor(pos / n);
  const base = PALETA[indice];
  return vuelta > 0 ? aclarar(base, 0.62 * (vuelta / (vuelta + 1))) : base;
}

/**
 * Ítems usables: con nombre y con porcentaje numérico. La API ya los filtra, pero el dashboard
 * no debe romperse si llega algo raro (ni mostrar filas vacías). Se respeta el orden en que
 * vienen: de mayor a menor, como los publica CAFCI.
 */
export function itemsValidos(items) {
  return (items || [])
    .filter((it) => it && typeof it.nombre === "string" && it.nombre.trim() && Number.isFinite(Number(it.porcentaje)))
    .map((it) => ({ nombre: it.nombre.trim(), porcentaje: Number(it.porcentaje) }));
}
