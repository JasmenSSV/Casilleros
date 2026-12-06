import json
from collections import Counter
from pathlib import Path

import pytest

from casilleros import REGLAS, asignar, clasificar, cumple, procesar, renderizar
from casilleros.cli import main
from casilleros.construir import construir, resumen_hoy
from casilleros.datos import CUPOS, generar
from casilleros.plantillas import PLANTILLAS, mensaje

RAIZ = Path(__file__).resolve().parents[1]


@pytest.fixture(scope="module")
def leads():
    return generar()


def test_86_leads_en_los_cinco_casilleros(leads):
    assert len(leads) == 86
    assert dict(Counter(l["etapa"] for l in leads)) == CUPOS
    assert CUPOS == {"Nuevo": 9, "Calificado": 21, "Asignado": 18, "Respondido": 27, "Sin respuesta": 11}


def test_la_bitacora_de_hoy_cuadra(leads):
    assert resumen_hoy(leads) == {"pasos": 62, "hecho": 60, "reintento": 1, "fallo": 1}


def test_rosa_quispe_es_el_lead_de_ejemplo(leads):
    rosa = next(l for l in leads if l["nombre"] == "Rosa Quispe")
    assert (rosa["ciudad"], rosa["canal"], rosa["interes"], rosa["asesor"], rosa["etapa"]) == (
        "Arequipa", "formulario", "medio", "Daniel", "Sin respuesta")
    pasos = [(e["t"], e["paso"], e["resultado"]) for e in rosa["eventos"]]
    assert ("2026-12-04T10:42", "Enviar bienvenida_v2", "hecho") in pasos
    assert pasos[-2] == ("2026-12-05T10:42", "Marcar sin respuesta", "hecho")
    assert pasos[-1] == ("2026-12-05T11:00", "Enviar recordatorio_v1", "programado")


def test_el_fallo_es_el_numero_sin_whatsapp(leads):
    fallos = [(l["nombre"], e) for l in leads for e in l["eventos"] if e["resultado"] == "fallo"]
    assert len(fallos) == 1
    nombre, evento = fallos[0]
    assert nombre == "Raúl Mendoza"
    assert evento["error"] == "WhatsApp rechazó la plantilla: el número no tiene WhatsApp."


def test_el_reintento_es_el_crm(leads):
    reintentos = [(l["nombre"], e["paso"]) for l in leads for e in l["eventos"] if e["resultado"] == "reintento"]
    assert reintentos == [("Jorge Huamán", "Crear contacto en CRM")]


def test_un_lead_duplicado_por_telefono(leads):
    duplicados = [(l["nombre"], l["duplicado_de"]) for l in leads if l.get("duplicado_de")]
    assert len(duplicados) == 1
    original = next(l for l in leads if l["id"] == duplicados[0][1])
    assert original["nombre"] == "Carmen Rojas"
    assert duplicados[0][0] == "Carmen Rojas M."


def test_prueba_de_regla_del_diseno():
    lead = {"ciudad": "Arequipa", "presupuesto": 1400, "canal": "formulario"}
    interes, regla, traza = clasificar(lead)
    assert (interes, regla) == ("medio", "R2")
    assert [t["cumple"] for t in traza] == [False, True]
    asesor, regla_a, traza_a, por_turno = asignar(dict(lead, interes=interes))
    assert (asesor, regla_a, por_turno) == ("Daniel", "A3", False)
    assert [t["id"] for t in traza_a] == ["A1", "A2", "A3"]


def test_limites_del_presupuesto():
    def interes(ciudad, p):
        return clasificar({"ciudad": ciudad, "presupuesto": p, "canal": "formulario"})[0]

    assert interes("Lima", 2001) == "alto"
    assert interes("Lima", 2000) == "medio"
    assert interes("Cusco", 5000) == "bajo"
    assert interes("Cusco", 800) == "medio"
    assert interes("Cusco", 799) == "bajo"


def test_cumple_con_valores_raros():
    assert cumple({"campo": "ciudad", "op": "es", "valor": "lima"}, {"ciudad": " Lima "})
    assert not cumple({"campo": "presupuesto", "op": ">", "valor": 10}, {"presupuesto": "mucho"})
    assert not cumple({"campo": "presupuesto", "op": ">", "valor": 10}, {})
    assert cumple({"campo": "canal", "op": "no es", "valor": "whatsapp"}, {"canal": "formulario"})


def test_gana_la_primera_regla_que_se_cumple():
    reordenadas = [r for r in REGLAS if r["id"] == "R3"] + [r for r in REGLAS if r["id"] != "R3"]
    lead = {"ciudad": "Lima", "presupuesto": 4000, "canal": "formulario"}
    assert clasificar(lead)[0] == "alto"
    assert clasificar(lead, reordenadas)[0] == "bajo"


def test_los_turnos_rotan(leads):
    sin_regla = [{"id": f"X{i}", "ciudad": "Tacna", "presupuesto": 500, "canal": "formulario"} for i in range(6)]
    asesores = [p["asesor"] for p in procesar(sin_regla)]
    assert asesores == ["Marta", "Camila", "Daniel", "Marta", "Camila", "Daniel"]


def test_los_datos_guardados_coinciden_con_las_reglas(leads):
    for lead, p in zip(leads, procesar(leads)):
        assert lead["interes"] == p["interes"]
        assert lead["asesor"] == p["asesor"]


def test_plantillas():
    assert renderizar("Hola {{1}} y {{9}}", {"1": "Rosa"}) == "Hola Rosa y {{9}}"
    lead = {"nombre": "Rosa Quispe", "asesor": "Daniel"}
    assert mensaje("bienvenida_v2", lead) == (
        "Hola Rosa, gracias por escribirnos. Soy Daniel, de Casilleros Demo. ¿Te llamo hoy o prefieres seguir por aquí?")
    assert mensaje("cita_confirmada_v1", lead, "8 de diciembre") == "Hola Rosa, tu cita con Daniel quedó para el 8 de diciembre."
    estados = {p["id"]: p["estado"] for p in PLANTILLAS}
    assert estados == {"bienvenida_v2": "aprobada", "recordatorio_v1": "aprobada", "cita_confirmada_v1": "pendiente"}


def test_los_datos_publicados_son_reproducibles():
    datos, esperado = construir()
    publicado = json.loads((RAIZ / "web/data.json").read_text(encoding="utf-8"))
    assert publicado == json.loads(json.dumps(datos, ensure_ascii=False))
    assert json.loads((RAIZ / "web/esperado.json").read_text(encoding="utf-8")) == esperado


def test_la_generacion_es_determinista():
    assert generar() == generar()


def test_cli_probar(capsys):
    assert main(["probar", "--ciudad", "Lima", "--presupuesto", "3000", "--canal", "formulario"]) == 0
    salida = capsys.readouterr().out
    assert "interés alto (R1) · asesor Marta (A1)" in salida
