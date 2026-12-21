# Brief del Prospector (memoria de negocio compartida)

## Quién soy y qué vendo
Comercial de **Revolut Business** para **España y Portugal** (habla español y portugués).
Vende principalmente **tarjetas de empresa con cashback** (y además: cuenta multidivisa, FX/forwards,
pagos masivos a proveedores, tarjetas virtuales ilimitadas por proveedor/campaña, gestión de gastos, API, Revolut Pay/adquirencia).

## Cliente ideal (ICP)
- **Gasto con tarjeta ≥ 1 M€/año** (mínimo exigido por Revolut). Ideal: varios millones.
- **Facturación de la sociedad que se ataca: ~15–35 M€** (máx. ~35 M€). Si el grupo factura más, buscar la
  **sociedad pequeña del grupo** (filial/hermana dentro de rango) y reportar también la **matriz grande**.
  El usuario verifica estructuras de grupo con DatosThief / registros mercantiles.
- Ratio buscado: empresas que facturan 20–30 M€ y gastan 5–6 M€ con tarjeta.

## Qué gasto con tarjeta buscamos (por prioridad)
1. **Travel (interchange más alto, más fácil de aprobar)**: agencias de viajes, DMCs, agencias de eventos/MICE,
   tour operadores, experiencias/excursiones (tipo bike tours), alquiler vacacional, rent-a-car, transfers,
   empresas que reservan hoteles/vuelos/entradas/museos para terceros. España y Portugal.
2. **Impuestos/tasas liquidables con tarjeta (solo España)**: gestorías de tráfico (tasas DGT, matriculaciones,
   transferencias, ITP), gestorías hipotecarias (ITP/AJD, notaría, registro), gestorías/asesorías que pagan
   tasas por cuenta de clientes. **En Portugal NO** (Revolut no es Multibanco; pagos AT van por referencia Multibanco).
3. **Ads / captación de leads**: empresas que gastan muchísimo en Google/Meta/TikTok Ads (lead-gen, comparadores,
   e-commerce/DTC, apps, academias online, clínicas, inmobiliarias, energía, seguros, etc.). España y Portugal.
4. **Mundo "cerca de travel"**: automoción (compraventa/renting/importación de coches), alquiler vacacional,
   movilidad, etc. y cualquier vertical nueva con mucho pago a proveedores liquidable con tarjeta.

## Contexto clave
- El CRM de Revolut está muy quemado: **pensar fuera de la caja**, evitar nombres obvios/grandes conocidos.
  Revisar `prospeccion/excluidas.csv` y `prospeccion/leads_maestro.csv` y **no repetir** empresas.
- Siempre **razón social exacta** (S.L., S.A., Lda., S.A.) y NIF/NIPC si se encuentra.
- Fuentes útiles: eInforma, Infocif, Iberinform, Axesor, Empresia, Libre BORME, El Economista ranking empresas,
  Racius / Einforma.pt / portugalio.com (PT), webs corporativas ("aviso legal"), Meta Ad Library,
  Google Ads Transparency Center, Similarweb, prensa sectorial (Hosteltur, Preferente, Publituris, Ambitur,
  Reason Why, Marketing Directo), rankings (El Economista, Expansión, Exame 500 Maiores PT).
- **Honestidad**: el gasto con tarjeta casi nunca es público → estimarlo con lógica explícita (p.ej.
  "agencia MICE de 25 M€: ~60% coste de servicios a proveedores, ~20% liquidable con tarjeta ≈ 3 M€").
  Marcar `confianza` = alta/media/baja. Nunca inventar razones sociales ni cifras de facturación: si no se
  encuentra, poner "no verificado".

## Formato de salida (JSON, una lista de objetos)
```json
{
  "pais": "ES|PT",
  "vertical": "Gestoría de tráfico",
  "empresa_objetivo": "RAZÓN SOCIAL EXACTA, S.L.",
  "nif": "B12345678 o no verificado",
  "facturacion_objetivo_meur": 22.5,
  "anio_facturacion": 2024,
  "matriz_grupo": "RAZÓN SOCIAL MATRIZ, S.A. o vacío si independiente",
  "facturacion_grupo_meur": 80,
  "gasto_tarjeta_estimado_meur": 3.0,
  "tipo_gasto": "Ads | Impuestos/tasas | Travel (hoteles, vuelos...) | Proveedores | ...",
  "que_venderle": "Tarjeta empresa cashback para tasas DGT + tarjetas virtuales por cliente",
  "logica_estimacion": "por qué estimas ese gasto",
  "senales": "evidencias concretas (nº anuncios activos, nº matriculaciones, etc.)",
  "web": "https://...",
  "fuentes": "URLs",
  "confianza": "alta|media|baja"
}
```
