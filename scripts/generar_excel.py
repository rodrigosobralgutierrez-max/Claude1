#!/usr/bin/env python3
"""Une los lotes JSON de prospección en el maestro CSV y genera los Excel.

Uso: python3 scripts/generar_excel.py [AAAA-MM-DD]
- Lee prospeccion/lotes/<fecha>_*.json (por defecto, hoy).
- Quita duplicados (NIF o razón social normalizada) contra el maestro y excluidas.csv.
- Añade las nuevas filas a prospeccion/leads_maestro.csv.
- Genera prospeccion/output/Prospeccion_<fecha>.xlsx (solo las nuevas) y
  prospeccion/output/Prospeccion_MAESTRO.xlsx (todas), ordenadas por gasto con tarjeta.
"""
import csv
import datetime as dt
import glob
import json
import os
import re
import sys
import unicodedata

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "prospeccion")
MAESTRO = os.path.join(BASE, "leads_maestro.csv")
EXCLUIDAS = os.path.join(BASE, "excluidas.csv")

CAMPOS = [
    "fecha", "pais", "vertical", "empresa_objetivo", "nif", "facturacion_objetivo_meur",
    "anio_facturacion", "matriz_grupo", "facturacion_grupo_meur", "gasto_tarjeta_estimado_meur",
    "tipo_gasto", "que_venderle", "logica_estimacion", "senales", "web", "fuentes", "confianza",
]
CABECERAS = {
    "fecha": "Fecha", "pais": "País", "vertical": "Vertical",
    "empresa_objetivo": "Razón social objetivo (sociedad pequeña)", "nif": "NIF / NIPC",
    "facturacion_objetivo_meur": "Facturación objetivo (M€)", "anio_facturacion": "Año fact.",
    "matriz_grupo": "Matriz / empresa grande del grupo", "facturacion_grupo_meur": "Facturación grupo (M€)",
    "gasto_tarjeta_estimado_meur": "Gasto con tarjeta estimado (M€/año)", "tipo_gasto": "Tipo de gasto",
    "que_venderle": "Qué venderle", "logica_estimacion": "Lógica de la estimación",
    "senales": "Señales / evidencias", "web": "Web", "fuentes": "Fuentes", "confianza": "Confianza",
}
ANCHOS = {"empresa_objetivo": 38, "matriz_grupo": 34, "que_venderle": 45, "logica_estimacion": 50,
          "senales": 50, "fuentes": 40, "web": 28, "tipo_gasto": 26, "vertical": 24}


def norm(s):
    s = str(s or "")
    sin_marca = re.sub(r"\([^)]*\)", "", s)  # "X, S.L. (marca Y)" == "X, S.L."
    if sin_marca.strip() and "no verificad" not in sin_marca.lower():
        s = sin_marca
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    s = re.sub(r"\b(s\.?l\.?u?|s\.?a\.?u?|lda|unipessoal|sociedad limitada|sociedad anonima)\b", "", s)
    return re.sub(r"[^a-z0-9]", "", s)


def num(v):
    try:
        return float(str(v).replace(",", "."))
    except (TypeError, ValueError):
        return 0.0


def leer_csv(path):
    if not os.path.exists(path):
        return []
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def claves(row):
    ks = set()
    nif = re.sub(r"[^A-Z0-9]", "", str(row.get("nif", "")).upper())
    if nif and "NOVERIFICADO" not in nif:
        ks.add("nif:" + nif)
    rs = norm(row.get("empresa_objetivo") or row.get("razon_social"))
    if rs:
        ks.add("rs:" + rs)
    return ks


def escribir_xlsx(rows, path, titulo):
    wb = Workbook()
    ws = wb.active
    ws.title = titulo[:31]
    cols = ["prioridad"] + CAMPOS
    ws.append(["#"] + [CABECERAS[c] for c in CAMPOS])
    for i, r in enumerate(rows, 1):
        ws.append([i] + [num(r.get(c)) if c.endswith("_meur") and r.get(c) not in ("", None) else r.get(c, "")
                         for c in CAMPOS])
    head_fill = PatternFill("solid", fgColor="191C1F")
    for cell in ws[1]:
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = head_fill
        cell.alignment = Alignment(wrap_text=True, vertical="center")
    colores = {"alta": "D9F2E3", "media": "FFF4CC", "baja": "FBE0E0"}
    idx_conf = cols.index("confianza") + 1
    for row in ws.iter_rows(min_row=2):
        conf = str(row[idx_conf - 1].value or "").lower()
        for cell in row:
            cell.alignment = Alignment(wrap_text=True, vertical="top")
        if conf in colores:
            row[idx_conf - 1].fill = PatternFill("solid", fgColor=colores[conf])
    for j, c in enumerate(cols, 1):
        ws.column_dimensions[get_column_letter(j)].width = ANCHOS.get(c, 14)
    ws.freeze_panes = "E2"
    ws.auto_filter.ref = ws.dimensions
    wb.save(path)


def main():
    fecha = sys.argv[1] if len(sys.argv) > 1 else dt.date.today().isoformat()
    maestro = leer_csv(MAESTRO)
    vistos = set()
    for r in maestro + leer_csv(EXCLUIDAS):
        vistos |= claves(r)

    nuevas, dup = [], 0
    for path in sorted(glob.glob(os.path.join(BASE, "lotes", f"{fecha}_*.json"))):
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
        if isinstance(data, dict):
            data = data.get("empresas") or data.get("leads") or []
        for r in data:
            r["fecha"] = fecha
            ks = claves(r)
            if ks & vistos:
                dup += 1
                continue
            if num(r.get("gasto_tarjeta_estimado_meur")) < 1:
                continue
            vistos |= ks
            nuevas.append({c: r.get(c, "") for c in CAMPOS})

    orden = lambda r: -num(r.get("gasto_tarjeta_estimado_meur"))
    nuevas.sort(key=orden)
    todas = sorted(maestro + nuevas, key=orden)

    with open(MAESTRO, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=CAMPOS, extrasaction="ignore")
        w.writeheader()
        w.writerows(todas)

    out = os.path.join(BASE, "output")
    os.makedirs(out, exist_ok=True)
    del_dia = [r for r in todas if r.get("fecha") == fecha]
    escribir_xlsx(del_dia, os.path.join(out, f"Prospeccion_{fecha}.xlsx"), f"Nuevas {fecha}")
    escribir_xlsx(todas, os.path.join(out, "Prospeccion_MAESTRO.xlsx"), "Maestro")
    print(f"{len(nuevas)} empresas nuevas ({dup} duplicadas descartadas). Maestro: {len(todas)}.")


if __name__ == "__main__":
    main()
