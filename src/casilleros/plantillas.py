import re

PLANTILLAS = [
    {"id": "bienvenida_v2", "estado": "aprobada",
     "texto": "Hola {{1}}, gracias por escribirnos. Soy {{2}}, de Casilleros Demo. ¿Te llamo hoy o prefieres seguir por aquí?"},
    {"id": "recordatorio_v1", "estado": "aprobada",
     "texto": "Hola {{1}}, ayer te escribimos y no queremos que se te pase. ¿Te sirve que {{2}} te llame hoy?"},
    {"id": "cita_confirmada_v1", "estado": "pendiente",
     "texto": "Hola {{1}}, tu cita con {{2}} quedó para el {{3}}."},
]

VARIABLES = {
    "1": "Nombre del lead",
    "2": "Nombre del asesor",
    "3": "Fecha de la cita (solo cita_confirmada_v1)",
}


def primer_nombre(nombre):
    return nombre.split()[0] if nombre.split() else nombre


def renderizar(texto, valores):
    return re.sub(r"\{\{(\d)\}\}", lambda m: str(valores.get(m.group(1), m.group(0))), texto)


def mensaje(plantilla_id, lead, fecha=""):
    plantilla = next(p for p in PLANTILLAS if p["id"] == plantilla_id)
    valores = {"1": primer_nombre(lead["nombre"]), "2": lead["asesor"], "3": fecha}
    return renderizar(plantilla["texto"], valores)
