// Tests de los helpers de la composición de cartera (src/lib/cartera.js).
// Correr:  npm test        (runner de Node, sin dependencias nuevas)
import test from "node:test";
import assert from "node:assert/strict";
import { PALETA, colorCartera, itemsValidos } from "./cartera.js";

test("PALETA: 12 colores hex distintos", () => {
  assert.equal(PALETA.length, 12);
  assert.equal(new Set(PALETA).size, PALETA.length);
  for (const c of PALETA) assert.match(c, /^#[0-9a-f]{6}$/);
});

test("colorCartera: sigue la paleta en orden", () => {
  assert.equal(colorCartera(0), PALETA[0]);
  assert.equal(colorCartera(3), PALETA[3]);
  assert.equal(colorCartera("0"), PALETA[0]);
});

test("colorCartera: cuando se agota la paleta aclara el tono en vez de repetirlo", () => {
  // 25 activos es el máximo que publica CAFCI: ninguna porción puede quedar con el mismo color
  // que otra, así que la vuelta 1 (13ª porción) y la 2 (25ª) se aclaran.
  assert.equal(colorCartera(PALETA.length), "rgb(105, 147, 241)"); // #2563eb aclarado al 31%
  assert.equal(colorCartera(PALETA.length * 2), "rgb(127, 163, 243)"); // el mismo, al 41%
  assert.notEqual(colorCartera(PALETA.length), colorCartera(0));
  assert.notEqual(colorCartera(PALETA.length * 2), colorCartera(PALETA.length));
});

test("colorCartera: 25 activos dan 25 colores distintos", () => {
  const colores = Array.from({ length: 25 }, (_, i) => colorCartera(i));
  assert.equal(new Set(colores).size, 25);
});

test("colorCartera: el aclarado nunca llega al blanco puro", () => {
  assert.notEqual(colorCartera(PALETA.length * 20), "rgb(255, 255, 255)");
});

test("colorCartera: tolera un índice negativo o no numérico", () => {
  assert.equal(colorCartera(-1), PALETA[PALETA.length - 1]);
  assert.equal(colorCartera(-13), PALETA[PALETA.length - 1]); // envuelve: -13 % 12 = -1 → 11
  assert.equal(colorCartera("x"), PALETA[0]);
});

test("itemsValidos: descarta los ítems sin nombre o sin porcentaje numérico", () => {
  const items = [
    { nombre: "Pzo Fi $ Bco Nacion", porcentaje: 11.9 },
    { nombre: "", porcentaje: 5 },
    { nombre: "   ", porcentaje: 5 },
    { nombre: "Sin porcentaje" },
    { nombre: "Texto", porcentaje: "no es un número" },
    null,
  ];
  assert.deepEqual(itemsValidos(items), [{ nombre: "Pzo Fi $ Bco Nacion", porcentaje: 11.9 }]);
});

test("itemsValidos: recorta los espacios del nombre y pasa el porcentaje a número", () => {
  assert.deepEqual(itemsValidos([{ nombre: "  ON YPF  ", porcentaje: "7.5" }]), [{ nombre: "ON YPF", porcentaje: 7.5 }]);
});

test("itemsValidos: respeta el orden en que llegan (de mayor a menor)", () => {
  const items = [
    { nombre: "A", porcentaje: 13.7 },
    { nombre: "B", porcentaje: 11.9 },
    { nombre: "Resto de Activos", porcentaje: 2.5 },
  ];
  assert.deepEqual(
    itemsValidos(items).map((i) => i.nombre),
    ["A", "B", "Resto de Activos"],
  );
});

test("itemsValidos: sin items devuelve una lista vacía", () => {
  assert.deepEqual(itemsValidos(null), []);
  assert.deepEqual(itemsValidos(undefined), []);
  assert.deepEqual(itemsValidos([]), []);
});
