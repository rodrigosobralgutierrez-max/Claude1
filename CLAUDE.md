# Ecosistema de prospección — Revolut Business (España y Portugal)

Memoria permanente del proyecto. Todo agente o sesión que trabaje aquí debe leer esto primero,
junto con `prospeccion/BRIEF_PROSPECTOR.md` (ICP detallado y formato de datos).

## Resumen del negocio
- El usuario es comercial de Revolut Business en España y Portugal (habla español y portugués).
- Producto estrella para esta prospección: **tarjetas de empresa con cashback**. Mínimo de Revolut:
  **≥ 1 M€/año de gasto con tarjeta**.
- Sociedades objetivo: facturación de **~15–35 M€** (máximo ~35 M€). Si el grupo es mayor → atacar la
  **sociedad pequeña del grupo** y reportar también la **matriz grande** (el usuario lo verifica con DatosThief).
- Prioridad de verticales: **Travel** (interchange más alto, más fácil de aprobar) > **impuestos/tasas con
  tarjeta (solo ES; en PT no, Revolut no es Multibanco)** > **Ads/lead-gen** > verticales "cerca de travel"
  (automoción, alquiler vacacional, movilidad...) > nuevas verticales con mucho pago a proveedores.
- Funcionan bien hoy: gestorías de tráfico, gestorías hipotecarias, empresas de ads/lead-gen, agencias de
  viajes y eventos, experiencias tipo bike tours.
- El CRM de Revolut está quemado → pensar fuera de la caja, evitar nombres obvios, no repetir empresas
  (`prospeccion/leads_maestro.csv` + `prospeccion/excluidas.csv`).

## Agentes (`.claude/agents/`)
| Agente | Modelo | Rol |
|---|---|---|
| `director-verticales` | claude-opus-5-6 | Detecta y prioriza verticales nuevas; asigna al prospector la vertical del día. |
| `prospector` | claude-opus-5-6 | El más potente. Encuentra razones sociales (pequeña + matriz) con gasto con tarjeta ≥ 1 M€. |
| `verificador` | sonnet | Revisa los lotes: razón social, rango de facturación, duplicados, exclusiones, coherencia del gasto. |
| `revisor-ventas` | sonnet | Revisa emails/outreach antes de enviarlos (MEDDIC). |

## Flujo diario (lo ejecuta la tarea programada)
1. `director-verticales` lee `prospeccion/verticales.md` y elige 2–3 verticales del día (una nueva al menos).
2. `prospector` (uno por vertical, en paralelo) escribe `prospeccion/lotes/AAAA-MM-DD_<vertical>.json`.
3. `verificador` limpia los lotes del día.
4. `python3 scripts/generar_excel.py` → añade al maestro y genera `prospeccion/output/Prospeccion_AAAA-MM-DD.xlsx`
   (orden por gasto con tarjeta estimado, de mayor a menor) + `Prospeccion_MAESTRO.xlsx`.
5. Commit + push a la rama de trabajo.

## Reglas
- Nunca inventar razones sociales, NIF ni facturaciones. Lo no verificado se marca "no verificado".
- El gasto con tarjeta es casi siempre una estimación: explicar la lógica y poner confianza alta/media/baja.
- Aprendizaje: cuando el usuario diga qué funciona o no (sectores, empresas cerradas, rechazos), anotarlo en
  `prospeccion/aprendizajes.md` y en `prospeccion/verticales.md`.

## Red: dominios a permitir en el entorno (para verificar cuentas y razones sociales)
www.einforma.com, www.infocif.es, www.empresia.es, librebor.me, www.axesor.es, infonif.economia3.com,
www.eleconomista.es, ranking-empresas.eleconomista.es, empresite.eleconomista.es, www.boe.es, www.racius.com,
www.einforma.pt, www.portugalio.com, www.hosteltur.com, www.preferente.com, www.publituris.pt,
www.expansion.com, cincodias.elpais.com, www.facebook.com (Ad Library), adstransparency.google.com,
www.businesstravelnewseurope.com, www.bmegrowth.es, conocimiento.tourspain.es, alicanteplaza.es, marketing4ecommerce.net, www.modaes.com, rankings.statista.com
Si no están permitidos, los agentes trabajan solo con WebSearch y marcan como "no verificado" lo que no confirmen.
