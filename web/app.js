(function () {
  var C = window.Casilleros;
  var main = document.getElementById("contenido");
  var aviso = document.getElementById("aviso");
  var VISIBLES = 3;
  var POR_PAGINA = 9;
  var NOMBRES_RUTA = { casilleros: "Casilleros", ficha: "Ficha del lead", reglas: "Reglas", bitacora: "Bitácora", mensajes: "Mensajes", metodo: "Método" };
  var CAMPOS = { ciudad: "Ciudad", presupuesto: "Presupuesto", canal: "Canal", interes: "Interés" };
  var OPS = { "es": "es", "no es": "no es", ">": "mayor a", ">=": "como mínimo", "<": "menor a", "<=": "como máximo" };

  var D = null;
  var estado = {
    leads: [],
    reglas: [],
    extra: [],
    resueltos: {},
    canal: "todos",
    asesor: "todos",
    sim: "normal",
    expandidos: {},
    menu: null,
    filtroBit: "todo",
    bitMostrar: POR_PAGINA,
    notas: {},
    prueba: { ciudad: "Arequipa", presupuesto: "1400", canal: "formulario", resultado: null, error: "" },
    nuevaRegla: null,
    plantilla: "bienvenida_v2",
    previa: "",
    fecha: "8 de diciembre",
    movidos: 0,
    error: ""
  };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function dec(n) { return String(n).replace(".", ","); }
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function anunciar(t) {
    aviso.textContent = "";
    setTimeout(function () { aviso.textContent = t; }, 30);
  }

  function copiar(o) { return JSON.parse(JSON.stringify(o)); }

  function leadPorId(id) {
    return estado.leads.filter(function (l) { return l.id === id; })[0] || null;
  }

  function eventos() {
    var lista = [];
    estado.leads.forEach(function (l) {
      l.eventos.forEach(function (e, i) { lista.push({ lead: l, e: e, seq: i }); });
    });
    estado.extra.forEach(function (x, i) { lista.push({ lead: x.lead, e: x.e, seq: 100 + i }); });
    return lista;
  }

  function superado(item) {
    return !!estado.resueltos[item.e.t + "|" + item.lead.id + "|" + item.e.paso];
  }

  function resumen() {
    var dia = D.ahora.slice(0, 10);
    var r = { pasos: 0, hecho: 0, reintento: 0, fallo: 0, reintentado: 0 };
    eventos().forEach(function (it) {
      if (it.e.t.slice(0, 10) !== dia || it.e.resultado === "programado") return;
      if (superado(it)) { r.reintentado++; return; }
      r.pasos++;
      r[it.e.resultado]++;
    });
    r.pasos += r.reintentado;
    return r;
  }

  function lectura(id) {
    var regla = estado.reglas.filter(function (r) { return r.id === id; })[0];
    if (!regla) return "";
    var partes = C.textoCondiciones(regla.si);
    if (!partes) return regla.tipo === "asesor" && regla.entonces === "turnos" ? "se reparte por turnos entre los tres" : "ninguna anterior se cumple";
    return partes.map(function (p) {
      return p.texto + p.valores.join(" y ");
    }).join(" y ");
  }

  function marcas(interes) {
    var n = { alto: 3, medio: 2, bajo: 1 }[interes];
    var h = "";
    for (var i = 0; i < 3; i++) h += '<i class="' + (i < n ? "f" : "") + '"></i>';
    return '<span class="im" aria-hidden="true">' + h + "</span> " + cap(interes);
  }

  function tieneFallo(l) {
    var res = null;
    eventos().forEach(function (it) {
      if (it.lead.id !== l.id || superado(it)) return;
      if (it.e.resultado === "fallo") res = "Falló";
      else if (it.e.resultado === "reintento" && !res) res = "Reintentando";
    });
    return res;
  }

  function filtrados() {
    return estado.leads.filter(function (l) {
      if (estado.canal !== "todos" && l.canal !== estado.canal) return false;
      if (estado.asesor !== "todos" && l.asesor !== estado.asesor) return false;
      return true;
    });
  }

  function etapaAsignada(l) {
    return D.etapas.indexOf(l.etapa) >= 2;
  }

  function sobre(l, etapaActual) {
    var origen = l.canal === "formulario" ? "FORM.<br>WEB" : "WHATS-<br>APP";
    var fecha = C.etiquetaFecha(l.recibido, D.ahora);
    var avisos = "";
    if (l.duplicado_de) avisos += '<a class="sello" href="#ficha/' + l.id + '">Duplicado de ' + esc(l.duplicado_de) + "</a>";
    var f = tieneFallo(l);
    if (f) avisos += '<a class="sello' + (f === "Reintentando" ? " m" : "") + '" href="#bitacora">' + f + "</a>";
    var abierto = estado.menu === l.id;
    var opciones = D.etapas.filter(function (e) { return e !== etapaActual; });
    var menu = abierto
      ? '<div class="menu" role="menu" aria-label="Mover a">' + opciones.map(function (e) {
          return '<button type="button" role="menuitem" data-mover="' + l.id + '" data-etapa="' + esc(e) + '">' + esc(e) + "</button>";
        }).join("") + "</div>"
      : "";
    return '<article class="env" draggable="true" data-id="' + l.id + '">' +
      '<div class="sp">' + origen + "</div>" +
      '<div class="nm"><a href="#ficha/' + l.id + '">' + esc(l.nombre) + "</a></div>" +
      '<div class="mt" style="padding-right:62px">' + esc(l.ciudad) + ' · <span class="mo">' + fecha + "</span></div>" +
      '<div class="mt t">' + marcas(l.interes) + (etapaAsignada(l) ? " · " + esc(l.asesor) : "") + "</div>" +
      (avisos ? '<div class="avisos">' + avisos + "</div>" : "") +
      '<button type="button" class="mv" data-menu="' + l.id + '" aria-haspopup="menu" aria-expanded="' + abierto + '" aria-label="Mover a… ' + esc(l.nombre) + '">Mover a… <span aria-hidden="true">▾</span></button>' +
      menu + "</article>";
  }

  function pintarCasilleros() {
    var vacio = estado.sim === "vacio";
    var visibles = vacio ? [] : filtrados();
    var cuenta = C.contar(estado.leads, D.etapas);
    var r = resumen();
    var porRevisar = r.reintento + r.fallo;
    var total = vacio ? 0 : estado.leads.length;
    var sin = vacio ? 0 : cuenta["Sin respuesta"];
    var titulo = vacio
      ? "Todavía no llegó ningún lead"
      : total + " leads este mes: " + sin + " sin respuesta y " + porRevisar + " " + (porRevisar === 1 ? "fallo" : "fallos") + " por revisar";
    var h = '<h1>' + titulo + '</h1><p class="lead">5 de diciembre de 2026. Cada lead es un sobre; cada etapa, un casillero.</p>';
    if (estado.sim === "crm") {
      h += '<div class="alerta" role="alert"><p><span class="sello">Bigin no responde</span> Los leads nuevos esperan en «Nuevo» y el sistema reintenta solo cada 4 minutos, hasta 3 veces. También puedes reintentar a mano.</p><button type="button" class="btn r" data-accion="crm-ok">Reintentar ahora</button></div>';
    }
    var asesores = ["todos"].concat(D.asesores);
    h += '<div class="filtros"><div class="grupo" role="group" aria-label="Canal">' +
      [["todos", "Todos los canales"], ["formulario", "Formulario"], ["whatsapp", "WhatsApp"]].map(function (c) {
        return '<button type="button" class="chip" data-canal="' + c[0] + '" aria-pressed="' + (estado.canal === c[0]) + '">' + c[1] + "</button>";
      }).join("") + '</div><div class="grupo" role="group" aria-label="Asesor">' +
      asesores.map(function (a) {
        return '<button type="button" class="chip" data-asesor="' + a + '" aria-pressed="' + (estado.asesor === a) + '">' + (a === "todos" ? "Todos" : a) + "</button>";
      }).join("") + "</div>";
    if (porRevisar > 0) h += '<a class="sello" style="margin-left:auto" href="#bitacora">' + porRevisar + " " + (porRevisar === 1 ? "fallo" : "fallos") + " · ver bitácora</a>";
    h += "</div>";
    h += '<div class="tablero">';
    D.etapas.forEach(function (et) {
      var lista = visibles.filter(function (l) { return l.etapa === et; }).sort(function (a, b) {
        return a.recibido < b.recibido ? 1 : a.recibido > b.recibido ? -1 : 0;
      });
      var todos = estado.leads.filter(function (l) { return l.etapa === et; }).length;
      var n = vacio ? 0 : estado.canal === "todos" && estado.asesor === "todos" ? todos : lista.length;
      var tope = estado.expandidos[et] ? lista.length : VISIBLES;
      var mostrar = lista.slice(0, tope);
      var resto = lista.length - mostrar.length;
      h += '<section class="cas" data-etapa="' + esc(et) + '" aria-label="' + esc(et) + ", " + n + ' leads"><div class="pl"><b>' + esc(et) + '</b><span class="mo" style="font-weight:700">' + n + '</span></div><div class="in">';
      if (!mostrar.length) h += '<p class="vacio">' + (vacio ? "Sin sobres." : "Ningún sobre con estos filtros.") + "</p>";
      mostrar.forEach(function (l) { h += sobre(l, et); });
      if (resto > 0) h += '<button type="button" class="mas" data-mas="' + esc(et) + '">+ ' + resto + " sobres más</button>";
      else if (estado.expandidos[et] && lista.length > VISIBLES) h += '<button type="button" class="mas" data-mas="' + esc(et) + '">Mostrar menos</button>';
      h += "</div></section>";
    });
    h += "</div>";
    var suma = D.etapas.map(function (e) { return vacio ? 0 : cuenta[e]; });
    h += '<p class="k ayuda">Arrastra un sobre a otro casillero, o usa «Mover a…» con teclado: flechas para elegir, Enter para confirmar. ' + suma.join(" + ") + " = " + suma.reduce(function (a, b) { return a + b; }, 0) + ".</p>";
    h += '<div class="filtros" style="margin-top:22px"><span class="k">Ver estado</span><div class="grupo" role="group" aria-label="Estado de demostración">' +
      [["normal", "Normal"], ["vacio", "Sin leads"], ["crm", "CRM caído"]].map(function (s) {
        return '<button type="button" class="chip" data-sim="' + s[0] + '" aria-pressed="' + (estado.sim === s[0]) + '">' + s[1] + "</button>";
      }).join("") + "</div>" +
      (estado.movidos > 0 ? '<button type="button" class="btn s mini" data-accion="restablecer">Restablecer ' + estado.movidos + " " + (estado.movidos === 1 ? "movimiento" : "movimientos") + "</button>" : "") + "</div>";
    main.innerHTML = h;
  }

  function moverLead(id, etapa) {
    var l = leadPorId(id);
    if (!l || l.etapa === etapa) return;
    var de = l.etapa;
    l.etapa = etapa;
    estado.extra.push({ lead: l, e: { t: D.ahora, paso: "Mover a " + etapa, detalle: "Movido de «" + de + "» a «" + etapa + "» por una persona", resultado: "hecho", dur: 0, manual: true, movimiento: true } });
    estado.movidos++;
    estado.menu = null;
    pintar();
    var el = main.querySelector('[data-menu="' + id + '"]');
    if (el) el.focus();
    anunciar(l.nombre + " pasó a " + etapa + ". " + etapa + " tiene ahora " + C.contar(estado.leads, D.etapas)[etapa] + " leads.");
  }

  function restablecer() {
    estado.leads = copiar(D.leads);
    estado.extra = estado.extra.filter(function (x) { return !x.e.movimiento; });
    estado.movidos = 0;
    estado.menu = null;
    pintar();
    anunciar("Los sobres volvieron a su casillero original.");
  }

  function titulosEvento(l, e) {
    var p = e.paso;
    var o = { titulo: p, detalle: e.detalle, clase: "" };
    if (p === "Recibir lead") o = { titulo: "Recibido", detalle: e.detalle + ".", clase: "" };
    else if (p === "Clasificar") o = { titulo: "Clasificado: interés " + l.interes, detalle: "Regla " + l.regla_interes + ": " + lectura(l.regla_interes) + (l.duplicado_de ? ". Posible duplicado de " + l.duplicado_de + "." : "."), clase: "" };
    else if (p === "Crear contacto en CRM") {
      if (e.resultado === "reintento") o = { titulo: "Creando contacto en el CRM", detalle: e.error, clase: "m" };
      else o = { titulo: "Contacto creado en el CRM", detalle: "Bigin, en " + dec(e.dur) + " s.", clase: "" };
    } else if (p === "Asignar") o = { titulo: "Asignado a " + l.asesor, detalle: "Regla " + l.regla_asesor + ": " + lectura(l.regla_asesor) + ".", clase: "" };
    else if (p.indexOf("Enviar bienvenida") === 0) o = { titulo: "Plantilla enviada", detalle: e.detalle + ".", clase: "" };
    else if (p === "Respuesta recibida") o = { titulo: "Respondió", detalle: "«" + e.detalle + "»", clase: "" };
    else if (p === "Marcar sin respuesta") o = { titulo: "Sin respuesta en 24 h", detalle: "Pasa al casillero «Sin respuesta».", clase: "x" };
    else if (p === "Enviar recordatorio_v1") {
      if (e.resultado === "programado") o = { titulo: "Recordatorio programado", detalle: "recordatorio_v1, saldrá hoy a las 11:00.", clase: "m" };
      else if (e.resultado === "fallo") o = { titulo: "Recordatorio rechazado", detalle: e.error, clase: "x" };
      else o = { titulo: "Recordatorio enviado", detalle: "recordatorio_v1, entregado.", clase: "" };
    } else if (e.manual) o = { titulo: p, detalle: e.detalle + ".", clase: "m" };
    return o;
  }

  function matasellos(e, clase) {
    return '<div class="pmk ' + clase + '"><span>' + C.fechaCorta(e.t).toUpperCase() + "</span><span>" + C.hora(e.t) + "</span></div>";
  }

  function mensajes(l) {
    var lista = [];
    eventos().forEach(function (it) {
      if (it.lead.id !== l.id) return;
      if (it.e.plantilla && it.e.resultado === "hecho") lista.push({ de: "casilleros", t: it.e.t, plantilla: it.e.plantilla, texto: C.mensaje(D.plantillas, it.e.plantilla, l) });
      if (it.e.paso === "Respuesta recibida") lista.push({ de: "lead", t: it.e.t, texto: it.e.detalle });
    });
    return lista;
  }

  function pintarFicha(id) {
    var l = leadPorId(id) || leadPorId("L-" + "000") || null;
    var opciones = estado.leads.slice().sort(function (a, b) { return a.nombre < b.nombre ? -1 : 1; }).map(function (x) {
      return '<option value="' + x.id + '"' + (l && x.id === l.id ? " selected" : "") + ">" + esc(x.nombre) + " · " + x.id + "</option>";
    }).join("");
    var h = '<div class="filtros"><label class="k" for="elegir">Lead</label><select id="elegir" class="inp" style="max-width:340px">' + opciones + "</select></div>";
    var sello = '<span class="sello' + (l.etapa === "Sin respuesta" ? "" : " n") + '">' + esc(l.etapa) + "</span>";
    h += '<div style="margin-top:22px;display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 22px"><h1 style="margin:0">' + esc(l.nombre) + "</h1>" + sello + "</div>";
    h += '<div class="k" style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px 24px"><span>' + esc(l.ciudad) + "</span><span>" + (l.canal === "formulario" ? "Formulario web" : "WhatsApp") + "</span><span>Interés " + l.interes + "</span><span>Asesor: " + esc(l.asesor) + (etapaAsignada(l) ? "" : " (previsto)") + "</span><span>" + l.id + "</span></div>";
    if (l.duplicado_de) h += '<p class="alerta" style="margin-top:14px"><span><span class="sello">Duplicado</span> Tiene el mismo teléfono que <a href="#ficha/' + l.duplicado_de + '">' + l.duplicado_de + "</a>. Revisa si es la misma persona antes de escribirle otra vez.</span></p>";
    h += '<div class="cols"><div class="c1"><div class="sec"><h2 class="k">Recorrido, con matasellos</h2><div style="margin-top:10px">';
    var evs = eventos().filter(function (it) { return it.lead.id === l.id; }).sort(function (a, b) {
      return a.e.t < b.e.t ? -1 : a.e.t > b.e.t ? 1 : a.seq - b.seq;
    });
    evs.forEach(function (it) {
      var t = titulosEvento(l, it.e);
      h += '<div class="tl">' + matasellos(it.e, t.clase) + '<div class="tx"><strong>' + esc(t.titulo) + '</strong><div class="dt">' + esc(t.detalle) + "</div></div></div>";
    });
    h += "</div></div></div>";
    h += '<div class="c2"><div class="sec"><h2 class="k">Datos</h2><div class="tw"><table class="tb" style="min-width:320px"><tbody>' +
      '<tr><td>Teléfono</td><td class="mo">' + esc(l.telefono) + "</td></tr>" +
      '<tr><td>Correo</td><td class="mo">' + esc(l.correo) + "</td></tr>" +
      "<tr><td>Presupuesto</td><td>S/ " + C.miles(l.presupuesto) + "</td></tr>" +
      "<tr><td>Consulta</td><td>" + esc(l.consulta) + "</td></tr></tbody></table></div></div>";
    h += '<div class="sec"><h2 class="k">Conversación</h2>';
    var conv = mensajes(l);
    if (!conv.length) h += '<p class="k">Todavía no se le ha escrito.</p>';
    else {
      h += '<div class="conv">';
      conv.forEach(function (m) {
        h += '<div class="pn ' + (m.de === "lead" ? "lead-msg" : "pa") + '"><div class="k">' + (m.de === "lead" ? l.nombre + " · " : (m.plantilla + " · ")) + C.etiquetaFecha(m.t, D.ahora) + '</div><p style="margin:6px 0 0">' + esc(m.texto) + "</p></div>";
      });
      h += "</div>";
    }
    var f = tieneFallo(l);
    if (f) h += '<p class="k" style="margin-top:8px">' + (f === "Falló" ? "Hubo un paso que falló: míralo en la bitácora." : "Hay un paso reintentándose: míralo en la bitácora.") + "</p>";
    h += "</div>";
    var nota = estado.notas[l.id] != null ? estado.notas[l.id] : "";
    h += '<div class="sec"><h2 class="k">Nota del asesor</h2><label for="nt" class="k" style="display:block;margin-bottom:4px">' + esc(l.asesor) + '</label><textarea id="nt" class="inp" rows="3" data-nota="' + l.id + '">' + esc(nota) + '</textarea><div class="acciones"><button type="button" class="btn s" data-accion="nota" data-id="' + l.id + '">Guardar nota</button><span class="k" id="nota-estado" role="status"></span></div></div>';
    h += "</div></div>";
    main.innerHTML = h;
  }

  function reglasDeTipo(tipo) {
    return estado.reglas.filter(function (r) { return r.tipo === tipo; });
  }

  function textoRegla(r) {
    var partes = C.textoCondiciones(r.si);
    var sujeto = r.tipo === "interes" ? "el interés es <strong>" + esc(r.entonces) + "</strong>" : r.entonces === "turnos" ? "se reparte por turnos entre los tres" : "lo atiende <strong>" + esc(r.entonces) + "</strong>";
    if (!partes) return "<strong>Si</strong> ninguna anterior se cumple, " + sujeto + ".";
    var cond = partes.map(function (p) {
      return p.texto + p.valores.map(function (v) { return "<u>" + esc(v) + "</u>"; }).join(" y ");
    }).join(" y ");
    return "<strong>Si</strong> " + cond + ", " + sujeto + ".";
  }

  function bloqueReglas(tipo, titulo) {
    var lista = reglasDeTipo(tipo);
    var h = '<div class="sec"><h2 class="k">' + titulo + "</h2>";
    lista.forEach(function (r, i) {
      var ultima = i === lista.length - 1;
      h += '<div class="regla"><span class="id">' + esc(r.id) + "</span><div>" + textoRegla(r) + (r.propia ? ' <span class="sello n">Nueva</span>' : "") + '</div><div class="ac">' +
        '<button type="button" class="btn s mini" data-sube="' + r.id + '" aria-label="Subir la regla ' + r.id + '"' + (i === 0 ? " disabled" : "") + '>Subir</button>' +
        '<button type="button" class="btn s mini" data-baja="' + r.id + '" aria-label="Bajar la regla ' + r.id + '"' + (ultima ? " disabled" : "") + '>Bajar</button>' +
        (r.propia ? '<button type="button" class="btn s mini" data-quita="' + r.id + '" aria-label="Quitar la regla ' + r.id + '">Quitar</button>' : "") + "</div></div>";
    });
    return h + "</div>";
  }

  function formNueva() {
    var n = estado.nuevaRegla;
    if (!n) return "";
    function selCampo(i) {
      return '<select class="inp" data-nr="campo' + i + '" aria-label="Campo ' + (i + 1) + '">' + Object.keys(CAMPOS).filter(function (c) { return n.tipo === "asesor" || c !== "interes"; }).map(function (c) {
        return '<option value="' + c + '"' + (n.si[i].campo === c ? " selected" : "") + ">" + CAMPOS[c] + "</option>";
      }).join("") + "</select>";
    }
    function selOp(i) {
      return '<select class="inp" data-nr="op' + i + '" aria-label="Condición ' + (i + 1) + '">' + Object.keys(OPS).map(function (o) {
        return '<option value="' + o + '"' + (n.si[i].op === o ? " selected" : "") + ">" + OPS[o] + "</option>";
      }).join("") + "</select>";
    }
    var resultados = n.tipo === "interes" ? ["alto", "medio", "bajo"] : D.asesores;
    var h = '<form class="pn" style="margin-top:14px" data-form="nueva" novalidate aria-labelledby="nrt"><h3 id="nrt">Nueva regla</h3>' +
      '<label class="fl k" for="nr-tipo">Qué decide</label><select id="nr-tipo" class="inp" data-nr="tipo"><option value="interes"' + (n.tipo === "interes" ? " selected" : "") + '>Clasificar interés</option><option value="asesor"' + (n.tipo === "asesor" ? " selected" : "") + ">Asignar asesor</option></select>";
    n.si.forEach(function (c, i) {
      h += '<div class="k" style="margin-top:12px">Si ' + (i === 0 ? "" : "además ") + "</div>" +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px">' + selCampo(i) + selOp(i) +
        '<input class="inp" data-nr="valor' + i + '" aria-label="Valor ' + (i + 1) + '" value="' + esc(c.valor) + '"></div>';
    });
    h += '<div class="acciones">' + (n.si.length < 2 ? '<button type="button" class="btn s mini" data-accion="nr-mas">Agregar otra condición</button>' : "") + "</div>" +
      '<label class="fl k" for="nr-res">Entonces</label><select id="nr-res" class="inp" data-nr="entonces">' + resultados.map(function (r) {
        return '<option value="' + esc(r) + '"' + (n.entonces === r ? " selected" : "") + ">" + esc(cap(r)) + "</option>";
      }).join("") + "</select>";
    if (n.error) h += '<p class="err-campo" role="alert">' + esc(n.error) + "</p>";
    h += '<div class="acciones"><button type="submit" class="btn">Guardar regla</button><button type="button" class="btn s" data-accion="nr-cancelar">Cancelar</button></div><p class="k">Se coloca antes de la regla final «ninguna anterior se cumple».</p></form>';
    return h;
  }

  function trazaPrueba(lead, interes, regla, asesorRes) {
    var lineas = [];
    function recorre(tipo, ctx) {
      for (var i = 0; i < estado.reglas.length; i++) {
        var r = estado.reglas[i];
        if (r.tipo !== tipo) continue;
        var falla = null;
        for (var j = 0; j < r.si.length; j++) {
          if (!C.cumple(r.si[j], ctx)) { falla = r.si[j]; break; }
        }
        if (!falla) {
          lineas.push('<span class="mo">' + esc(r.id) + "</span> <strong>se cumple</strong> (" + esc(lectura(r.id)) + ")");
          return;
        }
        var t = C.textoCondiciones([falla])[0];
        lineas.push('<span class="mo">' + esc(r.id) + "</span> no se cumple (falla que " + esc(t.texto + t.valores.join("")) + ")");
      }
    }
    recorre("interes", lead);
    recorre("asesor", Object.assign({}, lead, { interes: interes }));
    return lineas.join("<br>");
  }

  function pintarReglas() {
    var p = estado.prueba;
    var h = '<h1>Reglas</h1><p class="lead">Se leen de arriba abajo; gana la primera que se cumple.</p>';
    h += '<div class="cols"><div style="flex:3 1 520px;min-width:0">' + bloqueReglas("interes", "Clasificación: interés") + bloqueReglas("asesor", "Asignación: asesor");
    h += '<div class="acciones"><button type="button" class="btn s" data-accion="nr-abrir">Agregar regla</button><button type="button" class="btn s" data-accion="reglas-reset">Restablecer reglas</button></div>' + formNueva() + "</div>";
    h += '<form class="pn" style="flex:2 1 340px;min-width:0;margin-top:34px" data-form="prueba" novalidate aria-labelledby="pr"><h3 id="pr">Probar con un lead de ejemplo</h3>' +
      '<label class="fl k" for="pc">Ciudad</label><input class="inp" id="pc" name="ciudad" type="text" value="' + esc(p.ciudad) + '" autocomplete="off">' +
      '<label class="fl k" for="pp">Presupuesto (S/)</label><input class="inp mo" id="pp" name="presupuesto" type="text" inputmode="numeric" value="' + esc(p.presupuesto) + '" autocomplete="off"' + (p.error ? ' aria-invalid="true" aria-describedby="pp-err"' : "") + ">" +
      (p.error ? '<p class="err-campo" id="pp-err">' + esc(p.error) + "</p>" : "") +
      '<label class="fl k" for="pk">Canal</label><select class="inp" id="pk" name="canal"><option value="formulario"' + (p.canal === "formulario" ? " selected" : "") + '>Formulario web</option><option value="whatsapp"' + (p.canal === "whatsapp" ? " selected" : "") + ">WhatsApp</option></select>" +
      '<div class="acciones"><button type="submit" class="btn">Probar</button></div>' +
      '<div class="res" role="status" aria-live="polite">' + (p.resultado ? '<div class="k">Resultado</div><div class="g">Interés ' + p.resultado.interes + " · asesor " + esc(p.resultado.asesor) + '</div><div class="traza">' + p.resultado.traza + "</div>" : '<div class="k">Resultado</div><p class="k">Aún no probaste ninguna regla.</p>') + "</div>" +
      '<div class="k" style="margin-top:10px">La prueba no guarda nada ni envía mensajes.</div></form></div>';
    main.innerHTML = h;
  }

  function probar() {
    var p = estado.prueba;
    var n = parseFloat(String(p.presupuesto).replace(/\s/g, "").replace(",", "."));
    if (isNaN(n) || n < 0) {
      p.error = "Escribe el presupuesto como número, por ejemplo 1400.";
      p.resultado = null;
      return;
    }
    p.error = "";
    var lead = { ciudad: p.ciudad.trim(), presupuesto: n, canal: p.canal };
    var c = C.clasificar(lead, estado.reglas);
    var a = C.asignar(Object.assign({}, lead, { interes: c.interes }), estado.reglas, 0, D.asesores);
    p.resultado = { interes: c.interes, asesor: a.asesor, traza: trazaPrueba(lead, c.interes, c.regla, a.asesor) };
  }

  function listaBitacora() {
    var f = estado.filtroBit;
    var dia = D.ahora.slice(0, 10);
    return eventos().filter(function (it) {
      if (it.e.resultado === "programado") return false;
      if (f === "fallos") return (it.e.resultado === "fallo" || it.e.resultado === "reintento") && !superado(it);
      if (f === "hoy") return it.e.t.slice(0, 10) === dia;
      return true;
    }).sort(function (a, b) {
      return a.e.t < b.e.t ? 1 : a.e.t > b.e.t ? -1 : b.seq - a.seq;
    });
  }

  function selloResultado(it) {
    if (superado(it)) return '<span class="sello m">Reintentado</span>';
    if (it.e.resultado === "fallo") return '<span class="sello">Falló</span>';
    if (it.e.resultado === "reintento") return '<span class="sello m">Reintentando 2 de 3</span>';
    return '<span class="sello n">Hecho</span>';
  }

  function pintarBitacora() {
    var r = resumen();
    var partes = [r.pasos + " pasos", r.hecho + " bien", r.reintento + " reintentando", r.fallo + " " + (r.fallo === 1 ? "falló" : "fallaron")];
    if (r.reintentado) partes.push(r.reintentado + " reintentado" + (r.reintentado === 1 ? "" : "s"));
    var h = '<h1>Bitácora</h1><p class="lead">Hoy, 5 de diciembre: ' + partes.join(" · ") + ".</p>";
    h += '<div class="filtros"><div class="grupo" role="group" aria-label="Filtrar pasos">' + [["todo", "Todo"], ["fallos", "Solo fallos"], ["hoy", "Hoy"]].map(function (c) {
      return '<button type="button" class="chip" data-fbit="' + c[0] + '" aria-pressed="' + (estado.filtroBit === c[0]) + '">' + c[1] + "</button>";
    }).join("") + "</div></div>";
    var lista = listaBitacora();
    var mostrar = lista.slice(0, estado.bitMostrar);
    h += '<div class="tw" style="margin-top:12px"><table class="tb" style="border-top:3px solid var(--navy);min-width:820px"><thead><tr><th>Hora</th><th>Lead</th><th>Paso</th><th>Resultado</th><th class="n">Duración</th><th><span class="solo-lector">Acción</span></th></tr></thead><tbody>';
    if (!mostrar.length) h += '<tr><td colspan="6" class="k">No hay pasos con este filtro.</td></tr>';
    mostrar.forEach(function (it) {
      var e = it.e;
      var clave = e.t + "|" + it.lead.id + "|" + e.paso;
      var accion = "";
      if (!superado(it) && e.resultado === "fallo") accion = '<button type="button" class="btn r mini" data-reintento="' + esc(clave) + '">Reintentar</button>';
      else if (!superado(it) && e.resultado === "reintento") accion = '<button type="button" class="btn s mini" data-reintento="' + esc(clave) + '">Reintentar ahora</button>';
      var hora = e.t.slice(0, 10) === D.ahora.slice(0, 10) ? C.hora(e.t) : C.fechaCorta(e.t) + " " + C.hora(e.t);
      h += "<tr><td class=\"mo\">" + hora + '</td><td><a href="#ficha/' + it.lead.id + '">' + esc(it.lead.nombre) + "</a></td><td>" + esc(e.paso) +
        (e.error && !superado(it) ? '<div class="err">' + esc(e.error) + "</div>" : "") +
        (e.manual ? '<div class="dt k">Hecho por una persona</div>' : "") + "</td><td>" + selloResultado(it) + '</td><td class="n mo">' + dec(e.dur.toFixed(1)) + " s</td><td>" + accion + "</td></tr>";
    });
    h += "</tbody></table></div>";
    h += '<p class="k ayuda">Mostrando ' + mostrar.length + " de " + lista.length + " · cada reintento queda registrado como un paso nuevo, sin borrar el anterior.</p>";
    if (lista.length > mostrar.length) h += '<div class="acciones"><button type="button" class="btn s" data-accion="bit-mas">Mostrar ' + Math.min(20, lista.length - mostrar.length) + " más</button></div>";
    main.innerHTML = h;
  }

  function reintentar(clave) {
    var it = eventos().filter(function (x) { return x.e.t + "|" + x.lead.id + "|" + x.e.paso === clave; })[0];
    if (!it) return;
    var nuevo;
    if (it.e.resultado === "reintento") {
      estado.resueltos[clave] = true;
      nuevo = { t: D.ahora, paso: it.e.paso, detalle: "Bigin, reintento manual", resultado: "hecho", dur: 1.3, manual: true };
      anunciar("El contacto de " + it.lead.nombre + " se creó en el CRM.");
    } else {
      nuevo = { t: D.ahora, paso: it.e.paso, detalle: it.e.error, resultado: "fallo", dur: 1.7, error: "Sigue igual: el número no tiene WhatsApp. Corrige el teléfono del lead antes de reintentar.", plantilla: it.e.plantilla, manual: true };
      anunciar("El reintento volvió a fallar: el número no tiene WhatsApp.");
    }
    estado.extra.push({ lead: it.lead, e: nuevo });
    pintar();
    var b = main.querySelector("[data-reintento]");
    if (b) b.focus();
  }

  function pintarMensajes() {
    var l = leadPorId(estado.previa) || leadPorId(D.leads.filter(function (x) { return x.nombre === "Rosa Quispe"; })[0].id);
    estado.previa = l.id;
    var h = '<h1>Mensajes</h1><p class="lead">Plantillas con variables. Meta debe aprobar cada una antes de usarla.</p>';
    h += '<div class="cols"><div class="c1"><div class="sec"><h2 class="k">Plantillas</h2>';
    D.plantillas.forEach(function (p) {
      var texto = esc(p.texto).replace(/\{\{(\d)\}\}/g, "<u>{{$1}}</u>");
      h += '<div class="pn" style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap"><strong class="mo">' + esc(p.id) + '</strong><span class="sello ' + (p.estado === "aprobada" ? "n" : "m") + '">' + (p.estado === "aprobada" ? "Aprobada" : "Pendiente de aprobación") + '</span></div><p style="margin:8px 0 0">' + texto + "</p></div>";
    });
    h += '<div class="tw"><table class="tb" style="min-width:380px"><thead><tr><th>Variable</th><th>Se llena con</th></tr></thead><tbody>' + Object.keys(D.variables).map(function (k) {
      return '<tr><td class="mo">{{' + k + "}}</td><td>" + esc(D.variables[k]) + "</td></tr>";
    }).join("") + "</tbody></table></div></div></div>";
    var p = D.plantillas.filter(function (x) { return x.id === estado.plantilla; })[0];
    var usaFecha = p.texto.indexOf("{{3}}") >= 0;
    var opcionesLead = estado.leads.slice().sort(function (a, b) { return a.nombre < b.nombre ? -1 : 1; }).map(function (x) {
      return '<option value="' + x.id + '"' + (x.id === l.id ? " selected" : "") + ">" + esc(x.nombre) + "</option>";
    }).join("");
    h += '<div class="c2"><div class="sec"><h2 class="k">Vista previa con ' + esc(l.nombre) + "</h2>" +
      '<label class="fl k" for="mp">Plantilla</label><select id="mp" class="inp" data-prev="plantilla">' + D.plantillas.map(function (x) {
        return '<option value="' + x.id + '"' + (x.id === p.id ? " selected" : "") + ">" + esc(x.id) + "</option>";
      }).join("") + "</select>" +
      '<label class="fl k" for="ml">Lead</label><select id="ml" class="inp" data-prev="lead">' + opcionesLead + "</select>" +
      (usaFecha ? '<label class="fl k" for="mf">Fecha de la cita</label><input id="mf" class="inp" data-prev="fecha" value="' + esc(estado.fecha) + '">' : "") +
      '<div class="pn" style="padding:20px 22px;border-width:2px;margin-top:14px"><div class="k">' + esc(p.id) + '</div><p class="msg">' + esc(C.mensaje(D.plantillas, p.id, Object.assign({}, l), estado.fecha)) + '</p><div class="mo" style="margin-top:14px;font-size:13px;color:var(--mute)">Se envía solo a números autorizados</div></div>' +
      (p.estado === "pendiente" ? '<p class="alerta" style="margin-top:12px"><span><span class="sello m">Pendiente</span> Meta todavía no aprueba esta plantilla: el sistema no puede enviarla y el paso quedaría en espera.</span></p>' : "") +
      '<div class="k" style="margin-top:8px">Así lo recibe el lead. No es una captura de WhatsApp.</div></div></div></div>';
    main.innerHTML = h;
  }

  function pintarMetodo() {
    var cuenta = C.contar(estado.leads, D.etapas);
    var h = '<h1>Método y límites</h1><p class="lead">Qué hace el sistema con cada lead, de dónde salen los datos y qué no cubre.</p>';
    h += '<div class="cols"><div class="c1"><div class="sec"><h2 class="k">El recorrido de un lead</h2><ol class="reglas-lista">' +
      "<li><strong>Nuevo:</strong> llega por formulario o mensaje y se registra.</li>" +
      "<li><strong>Calificado:</strong> las reglas de interés lo clasifican y se crea su contacto en el CRM (Zoho Bigin).</li>" +
      "<li><strong>Asignado:</strong> las reglas de asesor eligen a la persona y sale la plantilla de bienvenida por WhatsApp.</li>" +
      "<li><strong>Respondido:</strong> el lead contesta dentro de 24 h.</li>" +
      "<li><strong>Sin respuesta:</strong> pasan 24 h, el lead cambia de casillero y se programa un recordatorio.</li></ol></div>" +
      '<div class="sec"><h2 class="k">Cómo se comprobó</h2><p>Las reglas existen dos veces: en Python (<span class="mo">src/casilleros</span>) y en el navegador (<span class="mo">web/nucleo.js</span>). Las pruebas generan los 86 leads con una semilla fija, los clasifican con las dos versiones y comparan el resultado con una huella SHA-256. También comprueban que la bitácora de hoy sume ' + resumen().pasos + " pasos.</p>" +
      '<p class="k">Reparto actual: ' + D.etapas.map(function (e) { return e + " " + cuenta[e]; }).join(" · ") + ".</p></div>" +
      '<div class="sec"><h2 class="k">De dónde salen los datos</h2><p>Nombres, teléfonos, correos y consultas son inventados y se generan con la semilla <span class="mo">20261205</span>. «Hoy» es siempre el 5 de diciembre de 2026 a las 10:50, para que las cifras no cambien.</p></div></div>';
    h += '<div class="c2"><div class="sec"><h2 class="k">Estados que se pueden ver</h2><ul class="reglas-lista">' +
      '<li>Sin leads y CRM caído: botones «Ver estado» en <a href="#casilleros">Casilleros</a>.</li>' +
      '<li>Plantilla pendiente de aprobación: <a href="#mensajes">Mensajes</a>, plantilla <span class="mo">cita_confirmada_v1</span>.</li>' +
      '<li>Lead duplicado: <a href="#ficha">Ficha</a> de Carmen Rojas M. (mismo teléfono que Carmen Rojas).</li>' +
      '<li>Fallo de WhatsApp: <a href="#bitacora">Bitácora</a>, con «Reintentar».</li></ul></div>' +
      '<div class="sec"><h2 class="k">Lo que no hace</h2><ul class="reglas-lista">' +
      "<li>No envía mensajes a personas reales: el modo de prueba de WhatsApp solo admite números autorizados, y esta página no llama a ningún servicio.</li>" +
      "<li>Los leads son inventados.</li>" +
      "<li>No es un CRM completo: no hay pipeline de ventas, cotizaciones ni facturas.</li>" +
      "<li>Las reglas son condiciones simples (igual, mayor, menor); no hay puntaje ni aprendizaje automático.</li>" +
      "<li>Lo que mueves o reintentas aquí vive en esta pestaña y se pierde al recargar.</li></ul></div></div></div>";
    main.innerHTML = h;
  }

  function pintarError(msg) {
    main.innerHTML = '<h1>No se pudieron cargar los datos</h1><p class="lead">' + esc(msg) + " Abre la página desde un servidor, por ejemplo con <span class=\"mo\">python -m http.server 8000 --directory web</span>.</p>";
  }

  function rutaActual() {
    var partes = (location.hash || "#casilleros").slice(1).split("/");
    var ruta = partes[0] || "casilleros";
    if (!NOMBRES_RUTA[ruta]) ruta = "casilleros";
    return { ruta: ruta, id: partes[1] || "" };
  }

  function pintar() {
    var r = rutaActual();
    document.querySelectorAll(".tabs a").forEach(function (a) {
      if (a.getAttribute("data-ruta") === r.ruta) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    document.title = NOMBRES_RUTA[r.ruta] + " · Casilleros";
    if (!D) return;
    if (r.ruta === "casilleros") pintarCasilleros();
    else if (r.ruta === "ficha") {
      var id = r.id || D.leads.filter(function (x) { return x.nombre === "Rosa Quispe"; })[0].id;
      if (!leadPorId(id)) id = D.leads[0].id;
      pintarFicha(id);
    } else if (r.ruta === "reglas") pintarReglas();
    else if (r.ruta === "bitacora") pintarBitacora();
    else if (r.ruta === "mensajes") pintarMensajes();
    else pintarMetodo();
  }

  function irA() {
    estado.menu = null;
    pintar();
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }

  function mover(arr, id, delta) {
    var i = arr.findIndex(function (r) { return r.id === id; });
    var tipo = arr[i].tipo;
    var j = i + delta;
    while (j >= 0 && j < arr.length && arr[j].tipo !== tipo) j += delta;
    if (j < 0 || j >= arr.length) return;
    var tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }

  function guardarNueva() {
    var n = estado.nuevaRegla;
    var regla = { tipo: n.tipo, si: n.si.map(function (c) { return { campo: c.campo, op: c.op, valor: c.campo === "presupuesto" || c.op.charAt(0) === ">" || c.op.charAt(0) === "<" ? (isNaN(parseFloat(c.valor)) ? c.valor : parseFloat(c.valor)) : String(c.valor).trim() }; }), entonces: n.entonces };
    var problema = C.validarRegla(regla);
    if (problema) { n.error = problema; return false; }
    var prefijo = n.tipo === "interes" ? "R" : "A";
    var usados = estado.reglas.map(function (r) { return r.id; });
    var k = 1;
    while (usados.indexOf(prefijo + k) >= 0) k++;
    regla.id = prefijo + k;
    regla.propia = true;
    var pos = estado.reglas.length;
    for (var i = 0; i < estado.reglas.length; i++) {
      if (estado.reglas[i].tipo === n.tipo && estado.reglas[i].si.length === 0) { pos = i; break; }
    }
    estado.reglas.splice(pos, 0, regla);
    estado.nuevaRegla = null;
    anunciar("Regla " + regla.id + " guardada antes de la regla final.");
    return true;
  }

  function guardarNota(id) {
    var ta = main.querySelector("#nt");
    estado.notas[id] = ta.value;
    var ok = true;
    try { localStorage.setItem("casilleros-nota-" + id, ta.value); } catch (e) { ok = false; }
    var s = main.querySelector("#nota-estado");
    s.textContent = ok ? "Nota guardada en este navegador" : "Nota guardada mientras esta pestaña siga abierta";
  }

  function cargarNotas() {
    var rosa = D.leads.filter(function (x) { return x.nombre === "Rosa Quispe"; })[0];
    estado.notas[rosa.id] = "Pidió información de planes para 3 personas. Llamar después de las 5 p. m.";
    D.leads.forEach(function (l) {
      try {
        var v = localStorage.getItem("casilleros-nota-" + l.id);
        if (v != null) estado.notas[l.id] = v;
      } catch (e) { return; }
    });
  }

  function clic(ev) {
    var t = ev.target.closest("[data-menu],[data-mover],[data-canal],[data-asesor],[data-sim],[data-mas],[data-accion],[data-sube],[data-baja],[data-quita],[data-fbit],[data-reintento]");
    if (!t) {
      if (estado.menu) { estado.menu = null; pintar(); }
      return;
    }
    if (t.hasAttribute("data-menu")) {
      var id = t.getAttribute("data-menu");
      estado.menu = estado.menu === id ? null : id;
      pintar();
      var b = main.querySelector(estado.menu ? '[data-mover="' + id + '"]' : '[data-menu="' + id + '"]');
      if (b) b.focus();
    } else if (t.hasAttribute("data-mover")) moverLead(t.getAttribute("data-mover"), t.getAttribute("data-etapa"));
    else if (t.hasAttribute("data-canal")) { estado.canal = t.getAttribute("data-canal"); pintar(); foco('[data-canal="' + estado.canal + '"]'); }
    else if (t.hasAttribute("data-asesor")) { estado.asesor = t.getAttribute("data-asesor"); pintar(); foco('[data-asesor="' + estado.asesor + '"]'); }
    else if (t.hasAttribute("data-sim")) { estado.sim = t.getAttribute("data-sim"); pintar(); foco('[data-sim="' + estado.sim + '"]'); anunciar("Estado: " + t.textContent); }
    else if (t.hasAttribute("data-mas")) { var et = t.getAttribute("data-mas"); estado.expandidos[et] = !estado.expandidos[et]; pintar(); foco('[data-mas="' + et + '"]'); }
    else if (t.hasAttribute("data-sube")) { mover(estado.reglas, t.getAttribute("data-sube"), -1); pintar(); foco('[data-sube="' + t.getAttribute("data-sube") + '"]'); }
    else if (t.hasAttribute("data-baja")) { mover(estado.reglas, t.getAttribute("data-baja"), 1); pintar(); foco('[data-baja="' + t.getAttribute("data-baja") + '"]'); }
    else if (t.hasAttribute("data-quita")) {
      var q = t.getAttribute("data-quita");
      estado.reglas = estado.reglas.filter(function (r) { return r.id !== q; });
      pintar();
      anunciar("Regla " + q + " quitada.");
    } else if (t.hasAttribute("data-fbit")) { estado.filtroBit = t.getAttribute("data-fbit"); estado.bitMostrar = POR_PAGINA; pintar(); foco('[data-fbit="' + estado.filtroBit + '"]'); }
    else if (t.hasAttribute("data-reintento")) reintentar(t.getAttribute("data-reintento"));
    else {
      var a = t.getAttribute("data-accion");
      if (a === "crm-ok") { estado.sim = "normal"; pintar(); anunciar("Bigin respondió. Los leads nuevos siguen su camino."); }
      else if (a === "restablecer") restablecer();
      else if (a === "bit-mas") { estado.bitMostrar += 20; pintar(); }
      else if (a === "nota") guardarNota(t.getAttribute("data-id"));
      else if (a === "nr-abrir") {
        estado.nuevaRegla = { tipo: "interes", si: [{ campo: "ciudad", op: "es", valor: "" }], entonces: "alto", error: "" };
        pintar();
        foco("#nr-tipo");
      } else if (a === "nr-cancelar") { estado.nuevaRegla = null; pintar(); foco('[data-accion="nr-abrir"]'); }
      else if (a === "nr-mas") { estado.nuevaRegla.si.push({ campo: "presupuesto", op: ">", valor: "" }); pintar(); }
      else if (a === "reglas-reset") { estado.reglas = copiar(D.reglas); estado.nuevaRegla = null; pintar(); anunciar("Reglas restablecidas."); }
    }
  }

  function foco(sel) {
    var el = main.querySelector(sel);
    if (el) el.focus();
  }

  function cambio(ev) {
    var t = ev.target;
    if (t.id === "elegir") { location.hash = "#ficha/" + t.value; return; }
    if (t.hasAttribute("data-prev")) {
      var k = t.getAttribute("data-prev");
      if (k === "plantilla") estado.plantilla = t.value;
      else if (k === "lead") estado.previa = t.value;
      else if (k === "fecha") { estado.fecha = t.value; main.querySelector(".msg").textContent = C.mensaje(D.plantillas, estado.plantilla, leadPorId(estado.previa), estado.fecha); return; }
      pintar();
      foco(k === "plantilla" ? "#mp" : "#ml");
      return;
    }
    if (t.hasAttribute("data-nr")) {
      var n = estado.nuevaRegla;
      var campo = t.getAttribute("data-nr");
      var m = campo.match(/^(campo|op|valor)(\d)$/);
      if (m) n.si[+m[2]][m[1]] = t.value;
      else if (campo === "tipo") {
        n.tipo = t.value;
        n.entonces = n.tipo === "interes" ? "alto" : D.asesores[0];
        if (n.tipo === "interes") n.si.forEach(function (c) { if (c.campo === "interes") c.campo = "ciudad"; });
      } else n.entonces = t.value;
      if (m && m[1] !== "valor") { pintar(); foco('[data-nr="' + campo + '"]'); }
      return;
    }
    if (t.name === "ciudad") estado.prueba.ciudad = t.value;
    else if (t.name === "presupuesto") estado.prueba.presupuesto = t.value;
    else if (t.name === "canal") estado.prueba.canal = t.value;
  }

  function entrada(ev) {
    var t = ev.target;
    if (t.hasAttribute("data-prev") && t.getAttribute("data-prev") === "fecha") cambio(ev);
    else if (t.name === "ciudad") estado.prueba.ciudad = t.value;
    else if (t.name === "presupuesto") estado.prueba.presupuesto = t.value;
    else if (t.hasAttribute("data-nr") && /valor\d/.test(t.getAttribute("data-nr"))) estado.nuevaRegla.si[+t.getAttribute("data-nr").slice(5)].valor = t.value;
  }

  function enviar(ev) {
    var f = ev.target.closest("form");
    if (!f) return;
    ev.preventDefault();
    var tipo = f.getAttribute("data-form");
    if (tipo === "prueba") {
      probar();
      pintar();
      foco(estado.prueba.error ? "#pp" : ".res");
    } else if (tipo === "nueva") {
      if (guardarNueva()) pintar();
      else { pintar(); foco("[role=alert]"); }
    }
  }

  function teclado(ev) {
    var m = ev.target.closest('[role="menu"]');
    if (!m && ev.key === "Escape" && estado.menu) {
      var id0 = estado.menu;
      estado.menu = null;
      pintar();
      foco('[data-menu="' + id0 + '"]');
      return;
    }
    if (!m) return;
    var items = Array.prototype.slice.call(m.querySelectorAll('[role="menuitem"]'));
    var i = items.indexOf(document.activeElement);
    if (ev.key === "ArrowDown") { ev.preventDefault(); items[(i + 1) % items.length].focus(); }
    else if (ev.key === "ArrowUp") { ev.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    else if (ev.key === "Escape") {
      ev.preventDefault();
      var id = estado.menu;
      estado.menu = null;
      pintar();
      foco('[data-menu="' + id + '"]');
    }
  }

  var arrastrado = null;
  function arrastrar(ev) {
    var e = ev.target.closest && ev.target.closest(".env");
    if (!e) return;
    arrastrado = e.getAttribute("data-id");
    e.classList.add("arrastrando");
    ev.dataTransfer.effectAllowed = "move";
    ev.dataTransfer.setData("text/plain", arrastrado);
  }
  function sobreCas(ev) {
    var c = ev.target.closest && ev.target.closest(".cas");
    if (!c || !arrastrado) return;
    ev.preventDefault();
    document.querySelectorAll(".cas.sobre").forEach(function (x) { if (x !== c) x.classList.remove("sobre"); });
    c.classList.add("sobre");
  }
  function soltar(ev) {
    var c = ev.target.closest && ev.target.closest(".cas");
    if (!c || !arrastrado) return;
    ev.preventDefault();
    var id = arrastrado;
    arrastrado = null;
    moverLead(id, c.getAttribute("data-etapa"));
  }
  function finArrastre() {
    arrastrado = null;
    document.querySelectorAll(".cas.sobre,.env.arrastrando").forEach(function (x) { x.classList.remove("sobre", "arrastrando"); });
  }

  function tema() {
    var boton = document.getElementById("tema");
    var guardado = null;
    try { guardado = localStorage.getItem("tema"); } catch (e) { guardado = null; }
    var oscuro = guardado ? guardado === "oscuro" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    function aplicar() {
      document.documentElement.setAttribute("data-tema", oscuro ? "oscuro" : "claro");
      boton.setAttribute("aria-pressed", String(oscuro));
      boton.textContent = oscuro ? "Tema claro" : "Tema oscuro";
    }
    boton.addEventListener("click", function () {
      oscuro = !oscuro;
      try { localStorage.setItem("tema", oscuro ? "oscuro" : "claro"); } catch (e) { aplicar(); return; }
      aplicar();
    });
    aplicar();
  }

  tema();
  main.addEventListener("click", clic);
  main.addEventListener("change", cambio);
  main.addEventListener("input", entrada);
  main.addEventListener("submit", enviar);
  main.addEventListener("keydown", teclado);
  main.addEventListener("dragstart", arrastrar);
  main.addEventListener("dragover", sobreCas);
  main.addEventListener("drop", soltar);
  main.addEventListener("dragend", finArrastre);
  window.addEventListener("hashchange", irA);

  fetch("data.json").then(function (r) {
    if (!r.ok) throw new Error("data.json respondió " + r.status + ".");
    return r.json();
  }).then(function (d) {
    D = d;
    estado.leads = copiar(D.leads);
    estado.reglas = copiar(D.reglas);
    cargarNotas();
    pintar();
  }).catch(function (e) {
    pintarError(String(e.message || e));
  });
})();
