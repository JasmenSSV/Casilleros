const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const C = require("../web/nucleo.js");

const web = path.join(__dirname, "..", "web");
const datos = JSON.parse(fs.readFileSync(path.join(web, "data.json"), "utf8"));
const esperado = JSON.parse(fs.readFileSync(path.join(web, "esperado.json"), "utf8"));
const sha = (t) => crypto.createHash("sha256").update(t, "utf8").digest("hex");

test("el navegador clasifica y asigna igual que Python", () => {
  const res = C.procesar(datos.leads, datos.reglas, datos.asesores);
  assert.strictEqual(sha(C.huellaTexto(res)), esperado.huella_reglas);
  res.forEach((r, i) => {
    assert.strictEqual(r.interes, datos.leads[i].interes);
    assert.strictEqual(r.asesor, datos.leads[i].asesor);
  });
});

test("la plantilla se rellena igual que en Python", () => {
  const texto = datos.leads.map((l) => C.mensaje(datos.plantillas, "bienvenida_v2", l)).join("\n");
  assert.strictEqual(sha(texto), esperado.huella_mensajes);
});

test("86 leads repartidos en los cinco casilleros", () => {
  assert.strictEqual(datos.leads.length, 86);
  assert.deepStrictEqual(C.contar(datos.leads, datos.etapas), esperado.etapas);
  assert.deepStrictEqual(C.contar(datos.leads, datos.etapas), {
    "Nuevo": 9, "Calificado": 21, "Asignado": 18, "Respondido": 27, "Sin respuesta": 11
  });
});

test("la bitácora de hoy suma 62 pasos: 60 bien, 1 reintentando, 1 fallo", () => {
  const r = C.resumenHoy(datos.leads, datos.ahora);
  assert.deepStrictEqual(r, esperado.hoy);
  assert.deepStrictEqual(r, { pasos: 62, hecho: 60, reintento: 1, fallo: 1 });
});

test("detecta el lead duplicado por teléfono", () => {
  assert.deepStrictEqual(C.duplicados(datos.leads), esperado.duplicados);
  assert.strictEqual(C.duplicados(datos.leads).length, 1);
});

test("la prueba de la regla del diseño: Arequipa, S/ 1 400, formulario", () => {
  const lead = { ciudad: "Arequipa", presupuesto: 1400, canal: "formulario" };
  const c = C.clasificar(lead, datos.reglas);
  assert.strictEqual(c.interes, "medio");
  assert.strictEqual(c.regla, "R2");
  const a = C.asignar(Object.assign({}, lead, { interes: c.interes }), datos.reglas, 0, datos.asesores);
  assert.strictEqual(a.asesor, "Daniel");
  assert.strictEqual(a.regla, "A3");
});

test("los límites del presupuesto", () => {
  const f = (ciudad, p) => C.clasificar({ ciudad, presupuesto: p, canal: "formulario" }, datos.reglas).interes;
  assert.strictEqual(f("Lima", 2001), "alto");
  assert.strictEqual(f("Lima", 2000), "medio");
  assert.strictEqual(f("Cusco", 5000), "bajo");
  assert.strictEqual(f("Cusco", 800), "medio");
  assert.strictEqual(f("Cusco", 799), "bajo");
});

test("cambiar el orden de las reglas cambia el resultado", () => {
  const reglas = datos.reglas.slice();
  const i3 = reglas.findIndex((r) => r.id === "R3");
  const i1 = reglas.findIndex((r) => r.id === "R1");
  const [r3] = reglas.splice(i3, 1);
  reglas.splice(i1, 0, r3);
  const lead = { ciudad: "Lima", presupuesto: 4000, canal: "formulario" };
  assert.strictEqual(C.clasificar(lead, datos.reglas).interes, "alto");
  assert.strictEqual(C.clasificar(lead, reglas).interes, "bajo");
});

test("el reparto por turnos rota entre los tres asesores", () => {
  const lead = { ciudad: "Tacna", presupuesto: 500, canal: "formulario", interes: "bajo" };
  const vistos = [0, 1, 2, 3].map((t) => C.asignar(lead, datos.reglas, t, datos.asesores).asesor);
  assert.deepStrictEqual(vistos, ["Marta", "Camila", "Daniel", "Marta"]);
});

test("las fechas se leen como hoy, ayer o día y mes", () => {
  assert.strictEqual(C.etiquetaFecha("2026-12-05T09:12", datos.ahora), "hoy 09:12");
  assert.strictEqual(C.etiquetaFecha("2026-12-04T17:20", datos.ahora), "ayer 17:20");
  assert.strictEqual(C.etiquetaFecha("2026-12-03T16:20", datos.ahora), "3 dic 16:20");
});

test("las reglas se leen en lenguaje común", () => {
  const r2 = datos.reglas.find((r) => r.id === "R2");
  const t = C.textoCondiciones(r2.si);
  assert.strictEqual(t.length, 1);
  assert.strictEqual(t[0].texto, "el presupuesto está entre ");
  assert.deepStrictEqual(t[0].valores, ["S/ 800", "S/ 2 000"]);
  assert.strictEqual(C.textoCondiciones([]), null);
});

test("una regla incompleta se rechaza con un mensaje", () => {
  assert.match(C.validarRegla({ tipo: "interes", entonces: "alto", si: [{ campo: "presupuesto", op: ">", valor: "" }] }), /valor/);
  assert.match(C.validarRegla({ tipo: "interes", entonces: "alto", si: [{ campo: "presupuesto", op: ">", valor: "mucho" }] }), /número/);
  assert.strictEqual(C.validarRegla({ tipo: "asesor", entonces: "Marta", si: [{ campo: "ciudad", op: "es", valor: "Lima" }] }), "");
});
