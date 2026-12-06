import argparse
import json
import sys

from .plantillas import mensaje
from .reglas import REGLAS, asignar, clasificar
from .construir import escribir


def main(argv=None):
    ap = argparse.ArgumentParser(prog="casilleros")
    sub = ap.add_subparsers(dest="orden", required=True)
    sub.add_parser("construir", help="genera web/data.json y web/esperado.json")
    p = sub.add_parser("probar", help="clasifica un lead de ejemplo")
    p.add_argument("--ciudad", required=True)
    p.add_argument("--presupuesto", type=float, required=True)
    p.add_argument("--canal", choices=["formulario", "whatsapp"], required=True)
    args = ap.parse_args(argv)
    if args.orden == "construir":
        datos, esperado = escribir()
        print(json.dumps(esperado["etapas"], ensure_ascii=False))
        return 0
    lead = {"nombre": "Lead de prueba", "ciudad": args.ciudad, "presupuesto": args.presupuesto, "canal": args.canal}
    interes, regla_i, _ = clasificar(lead, REGLAS)
    lead["interes"] = interes
    asesor, regla_a, _, _ = asignar(lead, REGLAS, 0)
    lead["asesor"] = asesor
    print(f"interés {interes} ({regla_i}) · asesor {asesor} ({regla_a})")
    print(mensaje("bienvenida_v2", lead))
    return 0


if __name__ == "__main__":
    sys.exit(main())
