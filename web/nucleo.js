(function (raiz) {
  var MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

  function texto(v) {
    return String(v == null ? "" : v).trim().toLowerCase();
  }

  function cumple(cond, lead) {
    var actual = lead[cond.campo];
    if (cond.op === "es" || cond.op === "no es") {
      var igual = texto(actual) === texto(cond.valor);
      return cond.op === "es" ? igual : !igual;
    }
    var a = parseFloat(actual);
    var b = parseFloat(cond.valor);
    if (isNaN(a) || isNaN(b)) return false;
    if (cond.op === ">") return a > b;
    if (cond.op === ">=") return a >= b;
    if (cond.op === "<") return a < b;
    return a <= b;
  }

  function evaluar(reglas, tipo, lead) {
    var traza = [];
    for (var i = 0; i < reglas.length; i++) {
      var r = reglas[i];
      if (r.tipo !== tipo) continue;
      var ok = r.si.every(function (c) { return cumple(c, lead); });
      traza.push({ id: r.id, cumple: ok });
      if (ok) return { regla: r, traza: traza };
    }
    return { regla: null, traza: traza };
  }

  function clasificar(lead, reglas) {
    var e = evaluar(reglas, "interes", lead);
    return { interes: e.regla ? e.regla.entonces : "bajo", regla: e.regla ? e.regla.id : null, traza: e.traza };
  }

  function asignar(lead, reglas, turno, asesores) {
    var e = evaluar(reglas, "asesor", lead);
    if (!e.regla || e.regla.entonces === "turnos") {
      return { asesor: asesores[turno % asesores.length], regla: e.regla ? e.regla.id : null, traza: e.traza, porTurno: true };
    }
    return { asesor: e.regla.entonces, regla: e.regla.id, traza: e.traza, porTurno: false };
  }

  function procesar(leads, reglas, asesores) {
    var turno = 0;
    return leads.map(function (l) {
      var c = clasificar(l, reglas);
      var trabajo = Object.assign({}, l, { interes: c.interes });
      var a = asignar(trabajo, reglas, turno, asesores);
      if (a.porTurno) turno++;
      return { id: l.id, interes: c.interes, reglaInteres: c.regla, asesor: a.asesor, reglaAsesor: a.regla };
    });
  }

  function huellaTexto(resultados) {
    return resultados.map(function (r) { return r.id + "|" + r.interes + "|" + r.asesor; }).join("\n");
  }

  function renderizar(plantilla, valores) {
    return plantilla.replace(/\{\{(\d)\}\}/g, function (m, k) {
      return valores[k] != null ? String(valores[k]) : m;
    });
  }

  function primerNombre(nombre) {
    var p = String(nombre).trim().split(/\s+/);
    return p[0] || nombre;
  }

  function mensaje(plantillas, id, lead, fecha) {
    var p = plantillas.filter(function (x) { return x.id === id; })[0];
    return renderizar(p.texto, { 1: primerNombre(lead.nombre), 2: lead.asesor, 3: fecha || "" });
  }

  function soloDigitos(t) {
    return String(t || "").replace(/\D/g, "");
  }

  function duplicados(leads) {
    var vistos = {};
    var salida = [];
    leads.forEach(function (l) {
      var claves = [soloDigitos(l.telefono), texto(l.correo)].filter(Boolean);
      var previo = null;
      claves.forEach(function (k) { if (!previo && vistos[k]) previo = vistos[k]; });
      if (previo) salida.push([l.id, previo]);
      else claves.forEach(function (k) { vistos[k] = l.id; });
    });
    return salida;
  }

  function resumenHoy(leads, ahora) {
    var dia = ahora.slice(0, 10);
    var r = { pasos: 0, hecho: 0, reintento: 0, fallo: 0 };
    leads.forEach(function (l) {
      l.eventos.forEach(function (e) {
        if (e.t.slice(0, 10) !== dia || e.resultado === "programado") return;
        r.pasos++;
        r[e.resultado]++;
      });
    });
    return r;
  }

  function contar(leads, etapas) {
    var c = {};
    etapas.forEach(function (e) { c[e] = 0; });
    leads.forEach(function (l) { c[l.etapa]++; });
    return c;
  }

  function hora(t) {
    return t.slice(11, 16);
  }

  function fechaCorta(t) {
    return parseInt(t.slice(8, 10), 10) + " " + MESES[parseInt(t.slice(5, 7), 10) - 1];
  }

  function etiquetaFecha(t, ahora) {
    var dia = parseInt(t.slice(8, 10), 10);
    var hoy = parseInt(ahora.slice(8, 10), 10);
    if (t.slice(0, 7) === ahora.slice(0, 7)) {
      if (dia === hoy) return "hoy " + hora(t);
      if (dia === hoy - 1) return "ayer " + hora(t);
    }
    return fechaCorta(t) + " " + hora(t);
  }

  function miles(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  }

  function textoValor(c) {
    if (c.campo === "presupuesto") return "S/ " + miles(c.valor);
    return String(c.valor);
  }

  var NOMBRE_CAMPO = { ciudad: "la ciudad", presupuesto: "el presupuesto", canal: "el canal", interes: "el interés" };
  var NOMBRE_OP = { "es": "es", "no es": "no es", ">": "es mayor a", ">=": "es como mínimo", "<": "es menor a", "<=": "es como máximo" };

  function textoCondiciones(si) {
    if (!si.length) return null;
    var partes = [];
    var usados = {};
    si.forEach(function (c, i) {
      if (usados[i]) return;
      var par = null;
      if (c.op === ">=") {
        for (var j = i + 1; j < si.length; j++) {
          if (si[j].campo === c.campo && si[j].op === "<=") par = j;
        }
      }
      if (par !== null) {
        usados[par] = true;
        partes.push({ campo: c.campo, texto: NOMBRE_CAMPO[c.campo] + " está entre ", valores: [textoValor(c), textoValor(si[par])], entre: true });
      } else {
        partes.push({ campo: c.campo, texto: NOMBRE_CAMPO[c.campo] + " " + NOMBRE_OP[c.op] + " ", valores: [textoValor(c)], entre: false });
      }
    });
    return partes;
  }

  function validarRegla(r) {
    if (!r.tipo || (r.tipo !== "interes" && r.tipo !== "asesor")) return "Elige si la regla clasifica interés o asigna asesor.";
    if (!r.entonces) return "Falta el resultado de la regla.";
    for (var i = 0; i < r.si.length; i++) {
      var c = r.si[i];
      if (c.valor === "" || c.valor == null) return "Completa el valor de cada condición.";
      if (c.op !== "es" && c.op !== "no es" && isNaN(parseFloat(c.valor))) return "Con mayor o menor, el valor debe ser un número.";
    }
    return "";
  }

  raiz.Casilleros = {
    cumple: cumple,
    evaluar: evaluar,
    clasificar: clasificar,
    asignar: asignar,
    procesar: procesar,
    huellaTexto: huellaTexto,
    renderizar: renderizar,
    primerNombre: primerNombre,
    mensaje: mensaje,
    duplicados: duplicados,
    resumenHoy: resumenHoy,
    contar: contar,
    hora: hora,
    fechaCorta: fechaCorta,
    etiquetaFecha: etiquetaFecha,
    miles: miles,
    textoCondiciones: textoCondiciones,
    validarRegla: validarRegla
  };
  if (typeof module !== "undefined" && module.exports) module.exports = raiz.Casilleros;
})(typeof globalThis !== "undefined" ? globalThis : this);
