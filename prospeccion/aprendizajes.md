# Aprendizajes (feedback del comercial)

Añade aquí, con fecha, lo que funciona y lo que no. Los agentes lo leen en cada ciclo.

- 2026-12-21 — Funcionan: gestorías de tráfico, gestorías hipotecarias, empresas con mucho gasto en ads,
  agencias de viajes/eventos, experiencias tipo bike tours.
- 2026-12-21 — Travel es prioritario: interchange más alto y aprobación más fácil.
- 2026-12-21 — Pago de impuestos con tarjeta: funciona en España; en Portugal no (Revolut no es Multibanco).
- 2026-12-21 — El CRM de Revolut está quemado: evitar nombres obvios y grandes.
- 2026-12-21 — Limitación técnica: la red de la sesión bloquea infocif.es, racius.com, einforma (WebFetch). Los prospectores solo usan WebSearch; NIF/cuentas a confirmar con eInforma/DatosThief.
- 2026-12-22 — (agente) Traventia/YOUBID: Hosteltur recoge que esperaba superar 50 M€ en 2025; los 20 M€ del maestro son solo Portugal. Comprobar rango antes de llamar.
- 2026-12-22 — (agente) Las candidatas con facturación no verificada y probablemente < 15 M€ van a `prospeccion/reserva/`, no al maestro.
- 2026-12-22 — (agente) Cupo de 200 WebSearch por turno compartido entre subagentes: repartirlo (~60 por prospector).
- 2026-12-22 — Operativa: la tarea diaria corre en la sesión principal, que tiene escritura en GitHub. Las sesiones nuevas lanzadas por una tarea no la tienen (403) y su trabajo se queda sin subir.
- 2026-12-23 — (agente) Antes de descartar por tamaño, distinguir ventas brutas (prensa) de cifra contable: Hellotickets declara 120 M€ brutos y factura 21,7 M€.
- 2026-12-23 — (agente) Sin acceso a cuentas la calidad se agota: 5 de 7 empresas de hoy no tienen facturación publicada. Con los registros bloqueados, preferir empresas con cifra en prensa sectorial.
- 2026-12-23 — (agente) Rent-a-car rinde mal: la flota no se paga con tarjeta y combustible/taller puede no llegar a 1 M€.
- 2026-12-24 — (agente) Los rankings FT1000 y CEPYME500 por provincias publican ingresos por empresa, pero solo sirven con acceso a los artículos: con WebSearch, 20 búsquedas dieron 1 empresa.
- 2026-12-24 — (agente) En titulares de Modaes faltan comas decimales ("25 millones" puede ser 2,5). No fiarse del enlace.
- 2026-12-24 — (agente) E-commerce: calcular ads sobre la venta online propia (10% marca propia, 5% multimarca, supuestos). Multimarca de ~25 M€ roza el mínimo.
- 2026-12-24 — (agente) Encargos del director guardados en `prospeccion/encargos/<fecha>.md`.
- 2026-12-25 — (agente) MÉTODO: WebSearch con allowed_domains ranking-empresas.eleconomista.es y los listados sector-<CNAE>.html muestra nombres y algunas cifras aunque WebFetch esté bloqueado. En CNAE 7911 el rango 15-35 M€ cae hacia los puestos 60-110. Mezcla años.
- 2026-12-25 — (agente) Mirar quejas o denuncias publicadas (OCU, prensa) y problemas concursales antes de meter clínicas y captadores de leads: pueden frenar la aprobación.
- 2026-12-25 — (agente) Gestorías: 11 búsquedas sin volúmenes nuevos. Umbral orientativo: ~18.000 transferencias o ~10.000 matriculaciones al año = 1 M€ en tasas.
- 2026-12-25 — RESUELTO el bloqueo de red: registros y prensa ya se abren (ver "Red" en CLAUDE.md). Quedan sin efecto las notas anteriores que dicen que WebFetch está bloqueado. El usuario autoriza ampliar dominios si mejora el resultado.
- 2026-12-25 — (agente) Ritmo que aguanta elEconomista: ranking nacional a ~20 s por página; las fichas dan 429 enseguida. eInforma: 8-12 fichas por tanda. Iberinform: la mejor para NIF y tramo. El campo "Ventas 2.5M" de Empresia no es real.
- 2026-12-28 — (agente) Ciclo del día: 63 sociedades de la tabla cribadas, 11 al maestro (4 eventos/deporte, 7 captación), 0 de tasas. Con el tamaño ya resuelto, el cuello de botella es saber QUIÉN paga y CÓMO: buscar esa prueba antes que nada.
- 2026-12-28 — (agente, sin confirmar) Gestorías hipotecarias: Tecnotramit habría dicho en una reclamación de OCU que la provisión de fondos está en cuentas del banco y se paga desde ahí. Pregunta de cualificación: "¿la provisión está en vuestra cuenta o en la del banco?".
- 2026-12-28 — (agente) Marcas y patentes: las tasas por despacho rondan 0,6-1,3 M€ y suelen tener alternativa de cuenta corriente; no llegan a 1 M€ con tarjeta de forma prudente. OEPM, EUIPO y EPO aceptan tarjeta con excepciones (EPO: 10.000 €/día).
- 2026-12-28 — (agente) Por probar: pagar una tasa DGT con tarjeta Revolut; la DGT cobra por la pasarela de la AEAT y no se sabe si rechaza tarjetas de entidades no colaboradoras.
- 2026-12-30 — (agente) El 29-12 no hubo lista: el ciclo se quedó parado esperando una aprobación de red. Regla: pedir permisos (update_environment y similares) SOLO al final, con el Excel ya enviado.
- 2026-12-30 — (agente) 5 al maestro de ~69 cribadas (2 PT, 3 ES), todas con confianza baja. Desde ahora, sin prueba de que la sociedad compra lo que se le estima, va a reserva. Buscar primero la prueba (oferta de empleo de compra de anuncios o "alojamiento a cargo de la empresa", caso de cliente de Google/Meta/AWS) y cruzar después con la tabla de tamaños.
- 2026-12-30 — (agente) Portugal: Racius con curl da NIPC, sede y actos, no ventas; eInforma.pt pide verificación humana. El tamaño es el cuello de botella: unas 18 empresas quedaron aparcadas (no descartadas por mal encaje) solo por falta de cifra; ver el motivo en descartadas.csv.
- 2026-12-31 — (agente) 1 al maestro (Heymondo). Rescate de 22 de la reserva: 0 confirmadas. Buscar más en internet no resuelve quién paga; lo resuelve una llamada. El Excel lleva desde hoy una 2ª hoja "Por confirmar (llamada)" con la reserva en rango y ≥ 0,9 M€. No volver a buscar en la reserva sin un dato nuevo del comercial.
- 2026-12-31 — (agente) Técnicos desplazados: a ~90 €/noche, 1 M€ son ~50 personas fuera todo el año; filtrar por plantilla ≥ 150 antes de buscar. Partir de ofertas de empleo a ciegas rinde poco; funciona elegir una sociedad de la tabla y buscar su nombre + puesto ("paid media", "travel coordinator").
- 2027-01-01 — (agente) Tabla ampliada a 15-17 M€ (3.100 sociedades más): si una empresa española no aparece en ella, factura menos de ~14 M€ o más de ~35 M€. Ritmo usado: 1 página cada 20 s, sin bloqueos.
- 2027-01-01 — (agente, sin confirmar) Un extracto de la ayuda de Revolut dice que la cuenta no puede mover dinero de clientes: preguntar internamente cómo afecta a gestorías (provisiones de fondos) y agentes de yates.
- 2027-01-01 — (agente) 3 al maestro, las tres agencias independientes del tramo 15-17 M€ (Calafell Evasion, Armitour, Directia Travel): en travel, la tabla de tamaño + una consulta de actividad rinde más que perseguir pruebas de anuncios (0 de 25 en educación y venta online). Productoras de TV: cerrada, casi todas son filiales.
- 2027-01-01 — (agente) Buscar también en CNAE "raros" (4712, 8532, 4619, 7990): Northius y Selectra estaban ahí. No consultar servicios internos no documentados de webs (p. ej. el de Google Transparencia): si la página no muestra el dato, se deja para revisión manual.
- 2027-01-01 — (usuario) Aprobó abrir la red a cualquier web pública. Antes de dar por "sin prueba" una empresa, abrir su web, su aviso legal y sus ofertas.
