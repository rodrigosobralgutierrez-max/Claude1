#!/usr/bin/env python3
"""Acota la facturación de empresas españolas con el ranking nacional de elEconomista.

El ranking está ordenado por ventas y publica la cifra de parte de las empresas: una que la oculta
queda entre las dos vecinas con cifra. Uso:
  python3 scripts/acotar_facturacion.py buscar "NOMBRE" ...     -> puesto y horquilla
  python3 scripts/acotar_facturacion.py aplicar                 -> actualiza maestro, lotes y reserva
  python3 scripts/acotar_facturacion.py sector 7911 8230 ...    -> sociedades de esos CNAE no trabajadas
"""
import csv, glob, json, os, sys
from bisect import bisect_left, bisect_right
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from generar_excel import BASE, MAESTRO, EXCLUIDAS, CAMPOS, leer_csv, norm, num

ANIO = "2025"
TABLA = os.path.join(BASE, "fuentes", f"ranking_nacional_{ANIO}.csv")


def cargar():
    filas, conocidas = [], []
    for r in leer_csv(TABLA):
        p, v = int(r["puesto_nacional"]), r["ventas_o_tramo"].replace(".", "")
        v = int(v) if v.isdigit() else None
        filas.append((p, r, v))
        if v:
            conocidas.append((p, v))
    filas.sort(key=lambda x: x[0])
    conocidas.sort()
    ps = [p for p, _ in conocidas]
    out = []
    for p, r, v in filas:
        i, j = bisect_right(ps, p) - 1, bisect_left(ps, p)
        if i < 0 or j >= len(ps):
            continue
        out.append(dict(r, puesto=p, exacta=v, max=conocidas[i][1] / 1e6, min=conocidas[j][1] / 1e6))
    return out


def texto(e):
    if e["exacta"]:
        return f"{e['exacta'] / 1e6:.2f} M€ publicados"
    return f"entre {e['min']:.2f} y {e['max']:.2f} M€ (deducido por su puesto entre dos empresas con cifra)"


def main():
    modo, args = sys.argv[1], sys.argv[2:]
    T = cargar()
    if modo == "buscar":
        for a in args:
            for e in T:
                if a.upper() in e["razon_social"].upper():
                    print(e["puesto"], e["razon_social"], e["cnae"], e["provincia"], texto(e), sep=" | ")
        return
    idx = {}
    for e in T:
        idx.setdefault(norm(e["razon_social"]), []).append(e)
    idx = {k: v[0] for k, v in idx.items() if len(v) == 1 and k}
    maestro = leer_csv(MAESTRO)
    reservas = {f: json.load(open(f, encoding="utf-8")) for f in glob.glob(os.path.join(BASE, "reserva", "*.json"))}
    lotes = {f: json.load(open(f, encoding="utf-8")) for f in glob.glob(os.path.join(BASE, "lotes", "*.json"))}
    if modo == "sector":
        vistos = {norm(r.get("empresa_objetivo") or r.get("razon_social")) for g in
                  [maestro, leer_csv(EXCLUIDAS), leer_csv(os.path.join(BASE, "descartadas.csv")), *reservas.values()] for r in g}
        for e in T:
            if e["cnae"] in args and 15 <= e["min"] and e["max"] <= 35.5 and norm(e["razon_social"]) not in vistos:
                print(e["cnae"], e["puesto"], e["razon_social"], e["provincia"], texto(e), sep=" | ")
        return
    marca = f"[Ranking {ANIO}]"
    for origen, filas in [("maestro", maestro), *lotes.items(), *reservas.items()]:
        for r in filas:
            e = idx.get(norm(r["empresa_objetivo"]))
            if not e or r.get("pais") != "ES" or marca in str(r.get("senales", "")):
                continue
            antes, ahora = r.get("facturacion_objetivo_meur"), round((e["min"] + e["max"]) / 2, 1)
            previo = f" Dato anterior: {antes} M€ ({r.get('anio_facturacion') or 'sin año'})." if antes not in ("", None) else ""
            r["facturacion_objetivo_meur"], r["anio_facturacion"] = ahora, ANIO
            r["senales"] = f"{marca} Ventas {ANIO}: {texto(e)}, puesto {e['puesto']} de elEconomista.{previo} {r.get('senales') or ''}"
            if "lotes" not in origen:
                print(os.path.basename(origen), r["empresa_objetivo"][:50], antes or "-", "->", ahora, sep=" | ")
    with open(MAESTRO, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=CAMPOS, extrasaction="ignore")
        w.writeheader()
        w.writerows(maestro)
    for f, d in {**lotes, **reservas}.items():
        json.dump(d, open(f, "w", encoding="utf-8"), ensure_ascii=False, indent=2)


if __name__ == "__main__":
    main()
