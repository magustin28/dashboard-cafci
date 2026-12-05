// Tests de la lógica de "Mi Portfolio" (src/lib/portfolio.js).
// Correr:  npm test        (runner de Node, sin dependencias nuevas)
import test from "node:test";
import assert from "node:assert/strict";
import { filtrarCartera, agruparCartera, enriquecerCartera, dividirTenencias, resumenCartera } from "./portfolio.js";

// Dos suscripciones del mismo fondo (se agrupan) y una rescatada por completo.
const cartera = [
  {
    id: "a1",
    fondo_nombre: "Fondo A",
    moneda: "ARS",
    cuotapartes_disponibles: "100",
    precio_compra: "10",
    cantidad: "100",
    fecha_compra: "2026-01-01",
  },
  {
    id: "a2",
    fondo_nombre: "Fondo A",
    moneda: "ARS",
    cuotapartes_disponibles: "100",
    precio_compra: "20",
    cantidad: "100",
    fecha_compra: "2026-01-11",
  },
  { id: "b1", fondo_nombre: "Fondo B", moneda: "USD", cuotapartes_disponibles: "0", precio_compra: "50", cantidad: "10", fecha_compra: "2026-01-01" },
];

const planilla = [{ fondo: "Fondo A", valor: "20000", valorVarPct: "1.5" }];

test("filtrarCartera: por moneda y por nombre (sin distinguir mayúsculas)", () => {
  assert.deepEqual(
    filtrarCartera(cartera, { moneda: "USD" }).map((i) => i.id),
    ["b1"],
  );
  assert.deepEqual(
    filtrarCartera(cartera, { q: "  fondo a " }).map((i) => i.id),
    ["a1", "a2"],
  );
  assert.equal(filtrarCartera(cartera, {}).length, 3);
});

test("agruparCartera: una posición por fondo+moneda con precio ponderado", () => {
  const grupos = agruparCartera(cartera);
  assert.equal(grupos.length, 2);

  const a = grupos.find((g) => g.fondo_nombre === "Fondo A");
  assert.equal(a.cuotapartes_disponibles, 200);
  assert.equal(a.precio_compra, 15); // (100×10 + 100×20) / 200
  assert.equal(a.precio_suscripcion, 15);
  assert.equal(a._suscripciones.length, 2);

  const b = grupos.find((g) => g.fondo_nombre === "Fondo B");
  assert.equal(b.cuotapartes_disponibles, 0);
  assert.equal(b.precio_compra, 0);
  // Sin cuotapartes disponibles usa el ponderado de lo COMPRADO, no 0.
  assert.equal(b.precio_suscripcion, 50);
});

test("enriquecerCartera: match con la planilla y cálculo de rendimiento", () => {
  const [a, b] = enriquecerCartera(cartera, planilla, "2026-02-01");

  // valor de la planilla es por 1000 cuotapartes → 20000 / 1000 = 20 por cuotaparte
  assert.equal(a.precioActual, 20);
  assert.equal(a.costoTotal, 3000); // 200 × 15
  assert.equal(a.vActual, 4000);
  assert.equal(a.rendImporte, 1000);
  assert.equal(a.rendPct, 33.33); // (4000 − 3000) / 3000 × 100, redondeado a 2 decimales
  assert.equal(a.varDiariaPct, 1.5);
  assert.ok(a.tna !== null); // ponderada por las dos suscripciones

  // Sin match en la planilla no hay precio actual ni rendimiento.
  assert.equal(b.match, undefined);
  assert.equal(b.precioActual, null);
  assert.equal(b.rendPct, null);
});

test("dividirTenencias: separa lo que sigue en cartera de lo rescatado", () => {
  const { actual, historico } = dividirTenencias(enriquecerCartera(cartera, planilla, "2026-02-01"));
  assert.deepEqual(
    actual.map((i) => i.fondo_nombre),
    ["Fondo A"],
  );
  assert.deepEqual(
    historico.map((i) => i.fondo_nombre),
    ["Fondo B"],
  );
});

test("enriquecerCartera: variación del día en importe (valor de hoy contra el anterior)", () => {
  // 200 cuotapartes y el valor por mil pasa de 19.500 a 20.000 → 0,5 por cuotaparte → +100.
  const conAnterior = [{ fondo: "Fondo A", valor: "20000", valorAnt: "19500", valorVarPct: "2.5641" }];
  const [a] = enriquecerCartera(cartera, conAnterior, "2026-02-01");
  assert.equal(a.vActual, 4000);
  assert.equal(a.varDiariaImporte, 100);
});

test("enriquecerCartera: la variación del día en importe puede ser negativa", () => {
  const bajando = [{ fondo: "Fondo A", valor: "20000", valorAnt: "20200", valorVarPct: "-0.9901" }];
  const [a] = enriquecerCartera(cartera, bajando, "2026-02-01");
  assert.equal(a.varDiariaImporte, -40); // 200 × (20000 − 20200) / 1000
});

test("enriquecerCartera: sin valor anterior no hay variación del día en importe", () => {
  // planilla no trae `valorAnt` (es lo que pasa si CAFCI no publica el día anterior).
  const [a] = enriquecerCartera(cartera, planilla, "2026-02-01");
  assert.equal(a.varDiariaImporte, null);
});

test("enriquecerCartera: sin variación del día si toda la tenencia es del día de la planilla", () => {
  // La única suscripción se hizo el mismo día de la planilla: sus cuotapartes entraron al valor de
  // hoy, así que no hay base para la variación del día y la nota ~ +$ xx ~ no se muestra.
  const compradaHoy = [
    {
      id: "c1",
      fondo_nombre: "Fondo A",
      moneda: "ARS",
      cuotapartes_disponibles: "100",
      precio_compra: "20",
      cantidad: "100",
      fecha_compra: "2026-02-01",
    },
  ];
  const conAnterior = [{ fondo: "Fondo A", valor: "20000", valorAnt: "19500", valorVarPct: "2.5641" }];
  const [a] = enriquecerCartera(compradaHoy, conAnterior, "2026-02-01");
  assert.equal(a.varDiariaImporte, null);
  assert.equal(a.vActual, 2000); // el resto de los cálculos no cambia
  assert.equal(a.varDiariaPct, 2.5641); // el % del fondo sigue viniendo de la planilla
});

test("enriquecerCartera: la variación del día usa sólo las cuotapartes que ya existían ayer", () => {
  // La cartera de prueba tiene suscripciones del 01/01 y del 11/01, de 100 cuotapartes cada una.
  const conAnterior = [{ fondo: "Fondo A", valor: "20000", valorAnt: "19500", valorVarPct: "2.5641" }];
  // Planilla del 11/01: la suscripción de ese día no entra, así que la base son las 100 del 01/01.
  assert.equal(enriquecerCartera(cartera, conAnterior, "2026-01-11")[0].varDiariaImporte, 50);
  // Planilla del 12/01: las dos suscripciones son anteriores y la base son las 200.
  assert.equal(enriquecerCartera(cartera, conAnterior, "2026-01-12")[0].varDiariaImporte, 100);
});

test("enriquecerCartera: las cuotapartes rescatadas hoy no entran en la variación del día", () => {
  // Suscripción vieja con un rescate encima (quedan 300 de las 500 compradas) y una de hoy: la base
  // son las 300 que siguen en cartera, no las 500 originales ni las 300 + 100 de hoy.
  const conRescate = [
    {
      id: "r1",
      fondo_nombre: "Fondo A",
      moneda: "ARS",
      cuotapartes_disponibles: "300",
      precio_compra: "10",
      cantidad: "500",
      fecha_compra: "2026-01-01",
    },
    {
      id: "r2",
      fondo_nombre: "Fondo A",
      moneda: "ARS",
      cuotapartes_disponibles: "100",
      precio_compra: "20",
      cantidad: "100",
      fecha_compra: "2026-01-11",
    },
  ];
  const conAnterior = [{ fondo: "Fondo A", valor: "20000", valorAnt: "19500", valorVarPct: "2.5641" }];
  assert.equal(enriquecerCartera(conRescate, conAnterior, "2026-01-11")[0].varDiariaImporte, 150); // 300 × 0,5
});

test("enriquecerCartera: si la tenencia vieja quedó en cero, no hay variación del día", () => {
  // La suscripción vieja se rescató por completo hoy y lo único que queda es la de hoy: base 0.
  const soloNueva = [
    {
      id: "n1",
      fondo_nombre: "Fondo A",
      moneda: "ARS",
      cuotapartes_disponibles: "0",
      precio_compra: "10",
      cantidad: "500",
      fecha_compra: "2026-01-01",
    },
    {
      id: "n2",
      fondo_nombre: "Fondo A",
      moneda: "ARS",
      cuotapartes_disponibles: "100",
      precio_compra: "20",
      cantidad: "100",
      fecha_compra: "2026-01-11",
    },
  ];
  const conAnterior = [{ fondo: "Fondo A", valor: "20000", valorAnt: "19500", valorVarPct: "2.5641" }];
  assert.equal(enriquecerCartera(soloNueva, conAnterior, "2026-01-11")[0].varDiariaImporte, null);
});

test("enriquecerCartera: la fecha de la suscripción se compara por día, en cualquier formato", () => {
  // DD/MM/AAAA en la suscripción contra ISO en la planilla: es el mismo día igual.
  const enDdmmaaaa = [
    {
      id: "f1",
      fondo_nombre: "Fondo A",
      moneda: "ARS",
      cuotapartes_disponibles: "100",
      precio_compra: "10",
      cantidad: "100",
      fecha_compra: "01/01/2026",
    },
    {
      id: "f2",
      fondo_nombre: "Fondo A",
      moneda: "ARS",
      cuotapartes_disponibles: "100",
      precio_compra: "20",
      cantidad: "100",
      fecha_compra: "11/01/2026",
    },
  ];
  const conAnterior = [{ fondo: "Fondo A", valor: "20000", valorAnt: "19500", valorVarPct: "2.5641" }];
  assert.equal(enriquecerCartera(enDdmmaaaa, conAnterior, "2026-01-11")[0].varDiariaImporte, 50);
});

test("enriquecerCartera: los importes salen redondeados a centavos (sin ruido de coma flotante)", () => {
  // Caso real (Super Ahorro Plus - Clase A, 04/12): la suscripción se cargó al valor EXACTO del día
  // de la planilla. El costo y el valor actual se calculan por caminos distintos (precio ponderado
  // del grupo vs valor / 1000), así que quedaban a 1 ULP: el rendimiento daba 1,86e-14 en vez de 0 y
  // las celdas "Valor Actual" y "Rend. %" se pintaban de verde.
  const cp = "117288.4742";
  const exacta = [{ fondo: "Fondo A", valor: "682078.956", valorAnt: "681746.012", valorVarPct: "0.049" }];
  const susc = [
    {
      id: "x1",
      fondo_nombre: "Fondo A",
      moneda: "ARS",
      cuotapartes_disponibles: cp,
      precio_compra: "682.078956",
      cantidad: cp,
      fecha_compra: "2026-12-04",
    },
  ];
  const [a] = enriquecerCartera(susc, exacta, "2026-12-04");
  assert.equal(a.costoTotal, 80000000.03);
  assert.equal(a.vActual, a.costoTotal); // los dos al mismo centavo
  assert.equal(a.rendPct, 0); // exacto: no 1,86e-14
  assert.equal(a.rendImporte, 0);
  assert.equal(a.tna, null); // la suscripción es del día de la planilla: no hay días para anualizar
});

test("resumenCartera: totales, porcentaje y clase de color", () => {
  const { actual } = dividirTenencias(enriquecerCartera(cartera, planilla, "2026-02-01"));
  const r = resumenCartera(actual);
  assert.equal(r.totalARS, 3000);
  assert.equal(r.totalUSD, 0);
  assert.equal(r.vARS, 4000);
  assert.equal(r.rendARS, 1000);
  assert.equal(r.clsARS, "g");
  assert.equal(r.rendARSpct, 33.33); // (4000 − 3000) / 3000 × 100, redondeado a 2 decimales
  assert.equal(r.rendUSDpct, null);
  assert.equal(r.clsUSD, "y");
});

test("resumenCartera: cartera vacía devuelve ceros y porcentajes null", () => {
  const r = resumenCartera([]);
  assert.equal(r.totalARS, 0);
  assert.equal(r.totalUSD, 0);
  assert.equal(r.rendARSpct, null);
  assert.equal(r.rendUSDpct, null);
});
