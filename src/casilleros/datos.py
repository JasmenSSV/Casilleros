import random
from datetime import datetime, timedelta

from .plantillas import mensaje
from .reglas import REGLAS, asignar, clasificar

SEMILLA = 20261205
AHORA = datetime(2026, 12, 5, 10, 50)
ETAPAS = ["Nuevo", "Calificado", "Asignado", "Respondido", "Sin respuesta"]
CUPOS = {"Nuevo": 9, "Calificado": 21, "Asignado": 18, "Respondido": 27, "Sin respuesta": 11}
PASOS_HOY = 62

NOMBRES = ["Camila", "Diego", "Valeria", "Luis", "Mónica", "Renato", "Patricia", "Gustavo", "Silvia", "Fernando",
           "Daniela", "Álvaro", "Milagros", "César", "Gabriela", "Víctor", "Karina", "Óscar", "Liliana", "Miguel",
           "Julia", "Ernesto", "Alejandra", "Percy", "Natalia", "Rodrigo", "Fiorella", "Walter", "Bertha", "Ismael",
           "Yesenia", "Leandro", "Carla", "Mauricio", "Lourdes", "Enrique", "Pilar", "Sergio", "Rocío", "Jaime"]
APELLIDOS = ["Torres", "Salazar", "Medina", "Flores", "Castillo", "Vargas", "Núñez", "Herrera", "Cabrera", "Soto",
             "Palomino", "Espinoza", "Zegarra", "Valdivia", "Montes", "Ramos", "Chura", "Delgado", "Ortiz", "Benites",
             "Lazo", "Tapia", "Fuentes", "Aguilar", "Paz", "Cornejo", "Bravo", "Sandoval", "Mamani", "Gamarra"]
CIUDADES = [("Lima", 46), ("Arequipa", 12), ("Cusco", 10), ("Trujillo", 9), ("Piura", 8), ("Chiclayo", 7),
            ("Huancayo", 5), ("Tacna", 3)]
CONSULTAS = ["Planes para 3 personas", "Cotización para una oficina", "Precio del plan familiar",
             "Cobertura en mi distrito", "Quiero comparar dos planes", "Plan para un negocio pequeño",
             "Disponibilidad para este mes", "Información de pagos en cuotas"]
RESPUESTAS = ["Sí, llámame hoy por favor.", "Prefiero seguir por aquí, ¿me mandas el detalle?",
              "Gracias, ¿tienen algo más económico?", "Mañana en la tarde puedo hablar.",
              "Me interesa, ¿cuál es el siguiente paso?"]

FIJOS = [
    ("Marco Tello", "Lima", "formulario", 2600, "Nuevo", (5, 9, 12)),
    ("Lucía Paredes", "Cusco", "whatsapp", 1200, "Nuevo", (5, 8, 47)),
    ("Iván Salas", "Trujillo", "formulario", 500, "Nuevo", (5, 8, 3)),
    ("Carmen Rojas", "Lima", "formulario", 3400, "Calificado", (4, 17, 20)),
    ("Jorge Huamán", "Piura", "whatsapp", 1500, "Calificado", (5, 9, 3)),
    ("Elena Cárdenas", "Lima", "formulario", 2200, "Calificado", (4, 15, 40)),
    ("Pablo Ríos", "Lima", "formulario", 2900, "Asignado", (4, 12, 10)),
    ("Sofía Ayala", "Cusco", "whatsapp", 1100, "Asignado", (4, 11, 32)),
    ("Hugo Barreto", "Arequipa", "formulario", 1700, "Asignado", (4, 10, 5)),
    ("Teresa Vega", "Lima", "formulario", 4100, "Respondido", (3, 16, 20)),
    ("Andrés Poma", "Piura", "whatsapp", 900, "Respondido", (3, 14, 48)),
    ("Ruth Condori", "Lima", "formulario", 600, "Respondido", (3, 9, 30)),
    ("Rosa Quispe", "Arequipa", "formulario", 1400, "Sin respuesta", (4, 10, 38)),
    ("Raúl Mendoza", "Lima", "whatsapp", 500, "Sin respuesta", (4, 8, 21)),
    ("Nora Chávez", "Chiclayo", "formulario", 1300, "Sin respuesta", (3, 17, 2)),
]

VENTANAS = {
    "Nuevo": ((5, 5, 30), (5, 7, 55)),
    "Calificado": ((4, 8, 0), (4, 21, 0)),
    "Asignado": ((4, 8, 0), (4, 21, 30)),
    "Respondido": ((1, 8, 0), (3, 20, 0)),
    "Sin respuesta": ((3, 16, 0), (4, 10, 30)),
}

TILDES = str.maketrans("áéíóúñ", "aeioun")


def _dt(d, h, m):
    return datetime(2026, 12, d, h, m)


def _fmt(t):
    return t.strftime("%Y-%m-%dT%H:%M")


def _fecha_aleatoria(rng, ventana):
    a, b = _dt(*ventana[0]), _dt(*ventana[1])
    minutos = int((b - a).total_seconds() // 60)
    return a + timedelta(minutes=rng.randint(0, minutos))


def _ciudad(rng):
    x = rng.uniform(0, sum(p for _, p in CIUDADES))
    acum = 0
    for ciudad, peso in CIUDADES:
        acum += peso
        if x <= acum:
            return ciudad
    return CIUDADES[0][0]


def _presupuesto(rng, ciudad):
    base = rng.choice([400, 500, 700, 900, 1000, 1200, 1400, 1600, 1800, 2000])
    if ciudad == "Lima" and rng.random() < 0.55:
        base = rng.choice([2100, 2400, 2800, 3200, 3600, 4200])
    return base


def _telefono(n):
    return f"+51 900 {n // 1000:03d} {n % 1000:03d}"


def _evento(t, paso, detalle, resultado="hecho", dur=0.1, error=None, plantilla=None):
    e = {"t": _fmt(t), "paso": paso, "detalle": detalle, "resultado": resultado, "dur": round(dur, 1)}
    if error:
        e["error"] = error
    if plantilla:
        e["plantilla"] = plantilla
    return e


def _base_leads(rng):
    leads = []
    usados = set()
    for nombre, ciudad, canal, presupuesto, etapa, (d, h, m) in FIJOS:
        usados.add(nombre)
        leads.append({"nombre": nombre, "ciudad": ciudad, "canal": canal, "presupuesto": presupuesto,
                      "etapa": etapa, "recibido": _dt(d, h, m)})
    for etapa in ETAPAS:
        faltan = CUPOS[etapa] - sum(1 for f in FIJOS if f[4] == etapa)
        for _ in range(faltan):
            while True:
                nombre = f"{rng.choice(NOMBRES)} {rng.choice(APELLIDOS)}"
                if nombre not in usados:
                    usados.add(nombre)
                    break
            ciudad = _ciudad(rng)
            leads.append({"nombre": nombre, "ciudad": ciudad,
                          "canal": "whatsapp" if rng.random() < 0.38 else "formulario",
                          "presupuesto": _presupuesto(rng, ciudad), "etapa": etapa,
                          "recibido": _fecha_aleatoria(rng, VENTANAS[etapa])})
    leads.sort(key=lambda l: (l["recibido"], l["nombre"]))
    return leads


def _duplicar(leads):
    carmen = next(l for l in leads if l["nombre"] == "Carmen Rojas")
    fijos = {"Marco Tello", "Lucía Paredes", "Iván Salas"}
    copia = next(l for l in leads if l["etapa"] == "Nuevo" and l["nombre"] not in fijos)
    copia.update({"nombre": "Carmen Rojas M.", "ciudad": "Lima", "telefono": carmen["telefono"],
                  "correo": carmen["correo"]})


def _monto(n):
    return f"{n:,}".replace(",", " ")


def _eventos_base(lead, rng):
    t0 = lead["recibido"]
    etapa = lead["etapa"]
    origen = "Formulario web" if lead["canal"] == "formulario" else "WhatsApp"
    ev = [
        _evento(t0, "Recibir lead", f"{origen}, presupuesto S/ {_monto(lead['presupuesto'])}", dur=0.3),
        _evento(t0, "Clasificar", f"{lead['regla_interes']}: interés {lead['interes']}", dur=0.1),
    ]
    if etapa == "Nuevo":
        return ev, None
    t = t0 + timedelta(minutes=2)
    if lead["nombre"] == "Jorge Huamán":
        aviso = "Bigin no respondió en 30 s. Próximo intento en 4 min."
        ev.append(_evento(t, "Crear contacto en CRM", aviso, "reintento", 30.0, aviso))
        return ev, None
    ev.append(_evento(t, "Crear contacto en CRM", "Bigin", dur=rng.uniform(0.9, 1.6)))
    if etapa == "Calificado":
        return ev, None
    t += timedelta(minutes=1)
    ev.append(_evento(t, "Asignar", f"{lead['regla_asesor']}: {lead['asesor']}", dur=0.1))
    t += timedelta(minutes=1)
    ev.append(_evento(t, "Enviar bienvenida_v2", "bienvenida_v2, entregada", dur=rng.uniform(1.2, 2.0),
                      plantilla="bienvenida_v2"))
    return ev, t


def _completar(lead, t_envio, rng, responde_hoy):
    ev = lead["eventos"]
    if lead["etapa"] == "Respondido":
        if responde_hoy:
            t = _dt(5, 5, 30) + timedelta(minutes=rng.randint(0, 300))
        else:
            t = min(t_envio + timedelta(minutes=rng.randint(20, 1800)), datetime(2026, 12, 4, 23, 30))
        ev.append(_evento(t, "Respuesta recibida", rng.choice(RESPUESTAS), dur=0.2))
        return
    t = t_envio + timedelta(hours=24)
    ev.append(_evento(t, "Marcar sin respuesta", "Pasó 24 h sin respuesta", dur=0.1))
    t_rec = t + timedelta(minutes=18)
    if lead["nombre"] == "Raúl Mendoza":
        aviso = "WhatsApp rechazó la plantilla: el número no tiene WhatsApp."
        ev.append(_evento(t_rec, "Enviar recordatorio_v1", aviso, "fallo", 1.8, aviso, "recordatorio_v1"))
    elif t_rec <= AHORA:
        ev.append(_evento(t_rec, "Enviar recordatorio_v1", "recordatorio_v1, entregada",
                          dur=rng.uniform(1.2, 2.0), plantilla="recordatorio_v1"))
    else:
        ev.append(_evento(t_rec, "Enviar recordatorio_v1", "recordatorio_v1, saldrá a las 11:00", "programado",
                          0.0, plantilla="recordatorio_v1"))


def pasos_hoy(leads):
    return sum(1 for l in leads for e in l["eventos"]
               if e["t"].startswith("2026-12-05") and e["resultado"] in ("hecho", "fallo", "reintento"))


def generar():
    rng = random.Random(SEMILLA)
    leads = _base_leads(rng)
    for n, lead in enumerate(leads, 1):
        lead["id"] = f"L-{n:03d}"
        lead["telefono"] = _telefono(120000 + rng.randint(0, 800000))
        usuario = lead["nombre"].lower().translate(TILDES).replace(" ", ".")
        lead["correo"] = f"{usuario}@ejemplo.test"
        lead["consulta"] = rng.choice(CONSULTAS)
    _duplicar(leads)
    turno = 0
    for lead in leads:
        lead["interes"], lead["regla_interes"], _ = clasificar(lead, REGLAS)
        lead["asesor"], lead["regla_asesor"], _, por_turno = asignar(lead, REGLAS, turno)
        if por_turno:
            turno += 1
    envios = {}
    for lead in leads:
        lead["eventos"], t_envio = _eventos_base(lead, rng)
        envios[lead["id"]] = (t_envio, random.Random(rng.randint(0, 10**9)))
    for lead in leads:
        if lead["etapa"] == "Sin respuesta":
            t_envio, r = envios[lead["id"]]
            _completar(lead, t_envio, r, False)
    respondidos = sorted((l for l in leads if l["etapa"] == "Respondido"), key=lambda l: l["id"])
    hoy = PASOS_HOY - pasos_hoy(leads)
    if not 0 <= hoy <= len(respondidos):
        raise ValueError("los pasos de hoy no cuadran")
    for i, lead in enumerate(respondidos):
        t_envio, r = envios[lead["id"]]
        _completar(lead, t_envio, r, i < hoy)
    vistos = {}
    for lead in leads:
        lead["eventos"].sort(key=lambda e: e["t"])
        lead["recibido"] = _fmt(lead["recibido"])
        clave = "".join(c for c in lead["telefono"] if c.isdigit())
        if clave in vistos:
            lead["duplicado_de"] = vistos[clave]
            lead["eventos"][1]["detalle"] += f". Posible duplicado de {vistos[clave]}"
        else:
            vistos[clave] = lead["id"]
    return leads


def conversacion(lead):
    msgs = []
    for e in lead["eventos"]:
        if e.get("plantilla") and e["resultado"] == "hecho":
            msgs.append({"de": "casilleros", "t": e["t"], "texto": mensaje(e["plantilla"], lead)})
        if e["paso"] == "Respuesta recibida":
            msgs.append({"de": "lead", "t": e["t"], "texto": e["detalle"]})
    return msgs
