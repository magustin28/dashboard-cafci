// Tests del agrupado de la composición de cartera (src/lib/cartera.js).
// Correr:  npm test        (runner de Node, sin dependencias nuevas)
import test from "node:test";
import assert from "node:assert/strict";
import { PALETA, colorCartera, redondear2, itemsValidos, agruparCartera } from "./cartera.js";

// Cartera con n activos, del 1% al n% (ya viene ordenada de mayor a menor).
function cartera(n) {
  return Array.from({ length: n }, (_, i) => ({ nombre: `Activo ${i + 1}`, porcentaje: n - i }));
}

test("colorCartera: sigue la paleta en orden", () => {
  assert.equal(colorCartera(0), PALETA[0]);
  assert.equal(colorCartera(3), PALETA[3]);
});

test("colorCartera: cicla cuando hay más porciones que colores", () => {
  assert.equal(colorCartera(PALETA.length), PALETA[0]);
  assert.equal(colorCartera(PALETA.length + 2), PALETA[2]);
});

test("colorCartera: tolera un índice negativo o no numérico", () => {
  assert.equal(colorCartera(-1), PALETA[PALETA.length - 1]);
  assert.equal(colorCartera("0"), PALETA[0]);
});

test("redondear2: deja dos decimales", () => {
  assert.equal(redondear2(33.333333), 33.33);
  assert.equal(redondear2(2.5), 2.5);
  assert.equal(redondear2("13.7"), 13.7);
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

test("itemsValidos: sin items devuelve una lista vacía", () => {
  assert.deepEqual(itemsValidos(null), []);
  assert.deepEqual(itemsValidos(undefined), []);
  assert.deepEqual(itemsValidos([]), []);
});

test("agruparCartera: con pocos activos no hay 'Otros'", () => {
  const { principales, otros, detalle } = agruparCartera(cartera(3), 10);
  assert.equal(principales.length, 3);
  assert.equal(otros, null);
  assert.equal(detalle.length, 3);
  assert.deepEqual(
    detalle.map((d) => d.agrupado),
    [false, false, false],
  );
});

test("agruparCartera: con más activos que el tope, el resto va a 'Otros'", () => {
  // 12 activos del 12% al 1%: los 10 primeros quedan sueltos y los 2 últimos (2% + 1%) suman 3%.
  const { principales, otros, detalle } = agruparCartera(cartera(12), 10);
  assert.equal(principales.length, 10);
  assert.deepEqual(otros, { nombre: "Otros (2)", porcentaje: 3, cantidad: 2 });
  assert.equal(detalle.length, 12);
  assert.deepEqual(
    detalle.map((d) => d.agrupado),
    [false, false, false, false, false, false, false, false, false, false, true, true],
  );
});

test("agruparCartera: justo en el tope no arma 'Otros'", () => {
  const { principales, otros } = agruparCartera(cartera(10), 10);
  assert.equal(principales.length, 10);
  assert.equal(otros, null);
});

test("agruparCartera: respeta el orden que manda CAFCI", () => {
  const items = [
    { nombre: "Cta Cte $ Rem Bco Credicoop", porcentaje: 13.7 },
    { nombre: "Pzo Fi $ Bco Nacion", porcentaje: 11.9 },
    { nombre: "Resto de Activos", porcentaje: 2.5 },
  ];
  const { principales, detalle } = agruparCartera(items, 2);
  assert.deepEqual(
    principales.map((p) => p.nombre),
    ["Cta Cte $ Rem Bco Credicoop", "Pzo Fi $ Bco Nacion"],
  );
  assert.deepEqual(principales[0], { nombre: "Cta Cte $ Rem Bco Credicoop", porcentaje: 13.7 });
  assert.equal(detalle[2].nombre, "Resto de Activos");
  assert.equal(detalle[2].agrupado, true);
});

test("agruparCartera: redondea la suma de 'Otros' a dos decimales", () => {
  const items = [
    { nombre: "A", porcentaje: 50 },
    { nombre: "B", porcentaje: 33.333 },
    { nombre: "C", porcentaje: 16.667 },
  ];
  const { otros } = agruparCartera(items, 1);
  assert.equal(otros.porcentaje, 50);
});

test("agruparCartera: con una cartera vacía devuelve todo vacío", () => {
  const { lista, principales, otros, detalle } = agruparCartera([], 10);
  assert.deepEqual(lista, []);
  assert.deepEqual(principales, []);
  assert.equal(otros, null);
  assert.deepEqual(detalle, []);
});

test("agruparCartera: sin items devuelve todo vacío", () => {
  const { principales, otros } = agruparCartera(null);
  assert.deepEqual(principales, []);
  assert.equal(otros, null);
});

test("agruparCartera: con un tope inválido no agrupa", () => {
  assert.equal(agruparCartera(cartera(15), 0).principales.length, 15);
  assert.equal(agruparCartera(cartera(15), -3).otros, null);
  assert.equal(agruparCartera(cartera(15), "x").otros, null);
});
