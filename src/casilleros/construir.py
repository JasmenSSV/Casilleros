import hashlib
import json
from collections import Counter
from pathlib import Path

from .datos import AHORA, ETAPAS, generar, pasos_hoy
from .plantillas import PLANTILLAS, VARIABLES, mensaje
from .reglas import ASESORES, REGLAS, huella_texto, procesar

RAIZ = Path(__file__).resolve().parents[2]


def sha(texto):
    return hashlib.sha256(texto.encode("utf-8")).hexdigest()


def resumen_hoy(leads):
    hoy = AHORA.strftime("%Y-%m-%d")
    cuenta = Counter(e["resultado"] for l in leads for e in l["eventos"]
                     if e["t"].startswith(hoy) and e["resultado"] != "programado")
    return {"pasos": sum(cuenta.values()), "hecho": cuenta["hecho"], "reintento": cuenta["reintento"],
            "fallo": cuenta["fallo"]}


def construir():
    leads = generar()
    datos = {
        "ahora": AHORA.strftime("%Y-%m-%dT%H:%M"),
        "etapas": ETAPAS,
        "asesores": ASESORES,
        "reglas": REGLAS,
        "plantillas": PLANTILLAS,
        "variables": VARIABLES,
        "leads": leads,
    }
    procesados = procesar(leads)
    mensajes = "\n".join(mensaje("bienvenida_v2", l) for l in leads)
    esperado = {
        "etapas": dict(Counter(l["etapa"] for l in leads)),
        "total": len(leads),
        "huella_reglas": sha(huella_texto(procesados)),
        "huella_mensajes": sha(mensajes),
        "duplicados": [[l["id"], l["duplicado_de"]] for l in leads if l.get("duplicado_de")],
        "hoy": resumen_hoy(leads),
        "pasos_hoy": pasos_hoy(leads),
        "interes": dict(Counter(p["interes"] for p in procesados)),
        "asesores": dict(Counter(p["asesor"] for p in procesados)),
    }
    return datos, esperado


def escribir(destino=None):
    destino = Path(destino) if destino else RAIZ / "web"
    datos, esperado = construir()
    (destino / "data.json").write_text(json.dumps(datos, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (destino / "esperado.json").write_text(json.dumps(esperado, ensure_ascii=False, indent=1), encoding="utf-8")
    return datos, esperado


if __name__ == "__main__":
    d, e = escribir()
    print(len(d["leads"]), "leads", e["etapas"], e["hoy"])
