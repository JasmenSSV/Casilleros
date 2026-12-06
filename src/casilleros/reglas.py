ASESORES = ["Marta", "Camila", "Daniel"]

REGLAS = [
    {"id": "R1", "tipo": "interes", "si": [
        {"campo": "ciudad", "op": "es", "valor": "Lima"},
        {"campo": "presupuesto", "op": ">", "valor": 2000}], "entonces": "alto"},
    {"id": "R2", "tipo": "interes", "si": [
        {"campo": "presupuesto", "op": ">=", "valor": 800},
        {"campo": "presupuesto", "op": "<=", "valor": 2000}], "entonces": "medio"},
    {"id": "R3", "tipo": "interes", "si": [], "entonces": "bajo"},
    {"id": "A1", "tipo": "asesor", "si": [
        {"campo": "ciudad", "op": "es", "valor": "Lima"},
        {"campo": "interes", "op": "es", "valor": "alto"}], "entonces": "Marta"},
    {"id": "A2", "tipo": "asesor", "si": [
        {"campo": "canal", "op": "es", "valor": "whatsapp"}], "entonces": "Camila"},
    {"id": "A3", "tipo": "asesor", "si": [
        {"campo": "ciudad", "op": "es", "valor": "Arequipa"}], "entonces": "Daniel"},
    {"id": "A4", "tipo": "asesor", "si": [], "entonces": "turnos"},
]


def _texto(valor):
    return str(valor).strip().lower()


def cumple(condicion, lead):
    campo, op, valor = condicion["campo"], condicion["op"], condicion["valor"]
    actual = lead.get(campo)
    if op in ("es", "no es"):
        igual = _texto(actual) == _texto(valor)
        return igual if op == "es" else not igual
    try:
        a, b = float(actual), float(valor)
    except (TypeError, ValueError):
        return False
    return {">": a > b, ">=": a >= b, "<": a < b, "<=": a <= b}[op]


def evaluar(reglas, tipo, lead):
    traza = []
    for regla in reglas:
        if regla["tipo"] != tipo:
            continue
        ok = all(cumple(c, lead) for c in regla["si"])
        traza.append({"id": regla["id"], "cumple": ok})
        if ok:
            return regla, traza
    return None, traza


def clasificar(lead, reglas=REGLAS):
    regla, traza = evaluar(reglas, "interes", lead)
    return (regla["entonces"] if regla else "bajo"), (regla["id"] if regla else None), traza


def asignar(lead, reglas=REGLAS, turno=0):
    regla, traza = evaluar(reglas, "asesor", lead)
    if regla is None:
        return ASESORES[turno % len(ASESORES)], None, traza, True
    if regla["entonces"] == "turnos":
        return ASESORES[turno % len(ASESORES)], regla["id"], traza, True
    return regla["entonces"], regla["id"], traza, False


def procesar(leads, reglas=REGLAS):
    turno = 0
    salida = []
    for lead in leads:
        interes, regla_i, _ = clasificar(lead, reglas)
        trabajo = dict(lead, interes=interes)
        asesor, regla_a, _, por_turno = asignar(trabajo, reglas, turno)
        if por_turno:
            turno += 1
        salida.append({"id": lead["id"], "interes": interes, "regla_interes": regla_i,
                       "asesor": asesor, "regla_asesor": regla_a})
    return salida


def huella_texto(resultados):
    return "\n".join(f"{r['id']}|{r['interes']}|{r['asesor']}" for r in resultados)
