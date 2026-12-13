# RescateIA

**Rescate automático de llamadas perdidas por WhatsApp con un agente de IA**, para negocios locales en España (talleres, clínicas dentales y de fisio, reformas, fontaneros, instaladores…).

Cuando el negocio no puede coger el teléfono, el cliente no deja buzón de voz: cuelga y llama al siguiente de Google Maps. RescateIA detecta la llamada perdida y, en menos de 15 segundos, le escribe por WhatsApp con un agente de IA entrenado con la información del negocio que:

1. Retiene al cliente al momento.
2. Entiende qué necesita y lo cualifica (servicio, urgencia, disponibilidad).
3. Le lleva a una cita o pasa el lead cualificado al dueño por WhatsApp.
4. Demuestra el ROI en el panel: **ingresos rescatados estimados (€)**.

---

## Índice

- [Stack](#stack)
- [Arranque en local (5 minutos)](#arranque-en-local-5-minutos)
- [Probar el simulador](#probar-el-simulador)
- [Conectar Twilio](#conectar-twilio-voz--whatsapp)
- [Despliegue en Vercel + Neon/Supabase](#despliegue-en-vercel--neonsupabase)
- [Chuleta de códigos de desvío en España](#chuleta-de-códigos-de-desvío-en-españa)
- [Arquitectura](#arquitectura)
- [Variables de entorno](#variables-de-entorno)

---

## Stack

| Capa | Tecnología |
|---|---|
| Framework | Next.js 15 (App Router) + TypeScript estricto |
| UI | Tailwind CSS v4 + componentes propios estilo shadcn/ui, 100 % en español de España |
| Base de datos | PostgreSQL + Prisma ORM 6 (local, Neon o Supabase) |
| Autenticación | Sesiones JWT (HS256, `jose`) en cookie HTTP-only + `bcryptjs`. Roles `ADMIN` y `CLIENT` |
| Telefonía | SDK oficial de Twilio (Voice, WhatsApp, SMS) detrás de una interfaz `MessagingProvider` |
| IA | SDK oficial de Anthropic **o** de OpenAI (`LLM_PROVIDER`), con *tool calling* sobre el CRM |
| Validación | Zod en endpoints, formularios y variables de entorno |

---

## Arranque en local (5 minutos)

Requisitos: **Node.js ≥ 20.9** y **PostgreSQL** (con Docker o instalado).

```bash
# 1. Dependencias
npm install

# 2. Variables de entorno
cp .env.example .env
#    Genera AUTH_SECRET:  openssl rand -base64 48   y pégalo en .env
#    (Opcional) añade ANTHROPIC_API_KEY u OPENAI_API_KEY para usar la IA real

# 3. Base de datos (opción Docker)
docker compose up -d

# 4. Crear tablas y cargar datos de demo
npx prisma db push
npx prisma db seed

# 5. ¡A correr!
npm run dev
```

Abre <http://localhost:3000> e inicia sesión:

| Rol | Correo | Contraseña | Ve |
|---|---|---|---|
| ADMIN (agencia) | `admin@rescateia.es` | `Admin123!` | Todos los negocios |
| CLIENT (taller) | `taller@demo.es` | `Cliente123!` | Solo Taller Chamberí Motor |

El seed crea dos negocios completos (**Taller Mecánico Chamberí Motor** y **Clínica Dental Sonrisa Madrid**) con 14 leads, conversaciones y 18 llamadas de los últimos 14 días, para que el panel y la bandeja se vean vivos desde el primer minuto. Es idempotente: puedes relanzarlo para dejar la demo como nueva.

Otros scripts útiles:

```bash
npm run lint        # ESLint
npm run typecheck   # tsc --noEmit
npm run build       # build de producción
npm run db:studio   # Prisma Studio para ver los datos
```

---

## Probar el simulador

`/simulator` es la herramienta para **demos comerciales en directo**:

1. Elige un negocio y pulsa **Simular llamada perdida**.
2. Verás la llamada sonar, perderse y llegar el WhatsApp de rescate al "móvil del cliente".
3. Escribe como si fueras el cliente (o usa las sugerencias). Cada mensaje pasa por el **motor real**: mismo prompt, mismas herramientas y misma base de datos que en producción, pero sin Twilio.
4. En el panel derecho verás en vivo los datos que extrae la IA (nombre, servicio, urgencia, fecha…), el valor estimado y el **WhatsApp que recibiría el dueño** cuando la IA dispara la alerta.

> **Sin API key de IA** el sistema funciona en *modo demo* con un agente heurístico muy simple (se indica en la barra lateral). Para la experiencia real añade `ANTHROPIC_API_KEY` (o `OPENAI_API_KEY` con `LLM_PROVIDER=openai`).

Las simulaciones se guardan marcadas como `isSimulation` y **no cuentan** en las métricas del panel ni aparecen en la bandeja.

---

## Conectar Twilio (voz + WhatsApp)

### 1. Exponer tu entorno local con ngrok

```bash
ngrok http 3000
# Copia la URL https://xxxx.ngrok-free.app y ponla en .env:
APP_URL="https://xxxx.ngrok-free.app"
```

Reinicia `npm run dev` tras cambiar `.env`.

### 2. Credenciales

En <https://console.twilio.com> copia **Account SID** y **Auth Token** a `TWILIO_ACCOUNT_SID` y `TWILIO_AUTH_TOKEN`. Pon `TWILIO_DRY_RUN="false"` para que se envíen mensajes reales (con `true`, o sin credenciales, solo se registran en el log).

### 3. Número de voz (+34)

1. *Phone Numbers → Buy a number* → España, con capacidad **Voice** (y SMS si lo necesitas). Twilio exige un *Regulatory Bundle* con documentación de la empresa para números españoles.
2. En la configuración del número, **A call comes in** → *Webhook* → `POST`:
   `https://TU_DOMINIO/api/webhooks/twilio/voice`
3. En RescateIA, edita el negocio y pon ese número en **Número Twilio** (formato `+34911234567`).

El resultado del desvío (modo `FORWARD_FIRST`) llega solo a `/api/webhooks/twilio/voice-status`: no hay que configurarlo, lo indica el propio TwiML.

### 4. WhatsApp en Sandbox (pruebas)

1. *Messaging → Try it out → Send a WhatsApp message*. Únete al sandbox enviando el código `join xxx-yyy` desde tu móvil al `+1 415 523 8886`.
2. En *Sandbox settings*, **When a message comes in** → `POST`:
   `https://TU_DOMINIO/api/webhooks/twilio/whatsapp`
3. En `.env`:
   ```
   TWILIO_WHATSAPP_FROM="whatsapp:+14155238886"
   TWILIO_WHATSAPP_SANDBOX="true"
   ```
4. Llama desde ese mismo móvil al número de voz del negocio y no contestes: te llegará el WhatsApp de rescate. Respóndele y hablarás con la IA.

En sandbox el número de WhatsApp es compartido: el webhook identifica el negocio por la conversación más reciente de ese cliente.

### 5. WhatsApp en producción (plantillas)

Regla de WhatsApp Business: **el primer mensaje a alguien que no te ha escrito en las últimas 24 h debe ser una plantilla aprobada.**

1. Registra un remitente de WhatsApp (*Messaging → Senders → WhatsApp senders*) con tu Meta Business Manager. Lo ideal es usar el mismo número +34 del negocio.
2. Crea la plantilla en *Messaging → Content Template Builder*, categoría **Utility**, por ejemplo:
   > Hola, te escribimos de {{1}}. Hemos visto tu llamada y no hemos podido atenderte en este momento. ¿En qué te podemos ayudar?
3. Cuando Meta la apruebe, copia su **ContentSid** (`HX…`) en el campo **Plantilla WhatsApp aprobada** del negocio. La variable `{{1}}` se rellena con el nombre del negocio.
4. En `.env` pon `TWILIO_WHATSAPP_SANDBOX="false"` y `TWILIO_WHATSAPP_FROM` vacío (se usará el `twilioPhoneNumber` de cada negocio) o con tu remitente.
5. Configura el webhook de entrada del remitente: `https://TU_DOMINIO/api/webhooks/twilio/whatsapp`.
6. Activa `TWILIO_VALIDATE_SIGNATURE="true"`. `APP_URL` debe coincidir **exactamente** con la URL configurada en Twilio, o la firma no validará.

**SMS de respaldo:** si Twilio responde que el número no tiene WhatsApp (p. ej. un fijo) y el negocio tiene `smsFallbackEnabled`, se envía un SMS con enlace `wa.me` para continuar por WhatsApp.

**Alertas al dueño:** se envían por WhatsApp a `ownerNotificationWhatsApp`. Fuera de la ventana de 24 h, WhatsApp puede rechazarlas; en ese caso se intenta un SMS al teléfono del dueño. En producción, pide al dueño que escriba una vez al número o crea también una plantilla para las alertas.

---

## Despliegue en Vercel + Neon/Supabase

1. **Base de datos**
   - **Neon**: crea un proyecto y copia la *connection string* con pooling (`...-pooler...neon.tech/...?sslmode=require`).
   - **Supabase**: *Project Settings → Database → Connection string* (modo *Transaction*, puerto 6543) y añade `?pgbouncer=true&sslmode=require`.
2. Desde tu máquina, crea las tablas y (opcionalmente) los datos de demo contra esa base:
   ```bash
   DATABASE_URL="postgresql://..." npx prisma db push
   DATABASE_URL="postgresql://..." npx prisma db seed
   ```
   > Con Supabase usa la conexión **directa** (puerto 5432) para `db push`.
3. **Vercel**: importa el repositorio y añade las variables de `.env.example` (`DATABASE_URL`, `AUTH_SECRET`, `APP_URL=https://tu-app.vercel.app`, claves de IA y de Twilio). El `build` ya ejecuta `prisma generate`.
4. Actualiza los webhooks de Twilio a tu dominio de Vercel y activa `TWILIO_VALIDATE_SIGNATURE=true`.
5. Cambia las contraseñas de demo (o no ejecutes el seed en producción).

Los webhooks responden a Twilio al instante y ejecutan el rescate y la IA en segundo plano con `after()` de Next.js, así que funcionan bien en serverless. Si tus respuestas de IA tardan, sube el *Max Duration* de las funciones en Vercel.

---

## Chuleta de códigos de desvío en España

El modo más habitual es **`CONDITIONAL_REDIRECT`**: el negocio conserva su número y desvía a Twilio solo las llamadas que no coge. El dueño marca el código en su móvil como si fuera una llamada (Movistar, Vodafone, Orange y la mayoría de OMV):

| Código | Qué hace |
|---|---|
| `**61*+34NUMERO_TWILIO#` | **Activar** desvío si no contesta (recomendado) |
| `**61*+34NUMERO_TWILIO*11*15#` | Igual, desviando a los **15 s** de tono (5-30 s) |
| `**67*+34NUMERO_TWILIO#` | Desviar si está **comunicando** |
| `**62*+34NUMERO_TWILIO#` | Desviar si está **apagado o sin cobertura** |
| `##61#` | **Desactivar** el desvío si no contesta |
| `##002#` | Desactivar **todos** los desvíos |
| `*#61#` | Comprobar el estado del desvío |

**Onboarding en 2 minutos:**

1. Da de alta el negocio en `/businesses/new` (nombre, ticket medio, servicios y precios).
2. Asígnale un número Twilio +34 y elige el modo **Desvío condicional**.
3. Pulsa **"Copiar instrucciones para enviar al cliente"** en la ficha y envíaselas por WhatsApp.
4. El cliente marca el código, se hace una llamada de prueba sin contestar… y le llega el WhatsApp. Ya está funcionando.

El modo **`FORWARD_FIRST`** se usa cuando el número de Twilio es el público (por ejemplo, en Google Maps o en anuncios): primero suena el teléfono del dueño durante `ringTimeoutSeconds` y, si no contesta (`no-answer`, `busy` o `failed`), se dispara el rescate.

---

## Arquitectura

```
prisma/
  schema.prisma          Modelo multi-tenant (User, Business, CallLog, Lead, Conversation, Message)
  seed.ts                Seed idempotente con datos de demo realistas
src/
  middleware.ts          Protección de rutas (JWT en cookie)
  lib/                   env (Zod), db, auth/sesiones, control de acceso, teléfonos, logger, validadores
  services/
    twilio.service.ts        MessagingProvider de Twilio + TwiML + validación de firma
    messaging.types.ts       Interfaz para cambiar de proveedor de mensajería
    telephony.service.ts     Lógica de voz (modos de llamada, CallLog idempotente)
    rescue.service.ts        Motor de rescate (cooldown, plantilla/texto, SMS de respaldo)
    ai.service.ts            Agente: Anthropic / OpenAI / demo, bucle de tool calling
    ai.prompt.ts             System prompt para WhatsApp en España y definición de herramientas
    conversation.service.ts  Mensajes entrantes, pausa de IA, mensajes manuales
    lead.service.ts          Actualización de leads (sin degradar estados)
    notification.service.ts  Resumen y alerta al dueño
    simulator.service.ts     Simulación de llamadas sin Twilio
    metrics.service.ts       KPIs y serie diaria del panel
  app/
    api/webhooks/twilio/{voice,voice-status,whatsapp}   Webhooks públicos (siempre TwiML válido)
    api/...                                              APIs internas autenticadas
    (app)/{dashboard,inbox,simulator,businesses,settings} Panel
    login/
```

### Flujo de una llamada perdida

1. **Twilio → `/api/webhooks/twilio/voice`**: se identifica el negocio por el número `To` y se registra el `CallLog` (idempotente por `CallSid`). Los números ocultos y los negocios en pausa se registran, pero no se rescatan.
2. **`FORWARD_FIRST`**: TwiML `<Dial>` al dueño. El resultado llega a `/voice-status`; si es `no-answer`, `busy` o `failed`, se rescata.
   **`CONDITIONAL_REDIRECT`**: `<Say>` en español con voz `Polly.Lucia` y rescate inmediato.
3. **Motor de rescate**: comprueba el cooldown por teléfono, crea o recupera el lead y la conversación, y envía la plantilla (producción) o el texto (sandbox). Si el canal WhatsApp no existe, envía un SMS.
4. **El cliente responde → `/api/webhooks/twilio/whatsapp`**: se guarda el mensaje (idempotente por `MessageSid`). Si la IA no está pausada, el agente recibe los últimos 15 mensajes, la base de conocimiento y la fecha y hora de Madrid, y llama a sus herramientas:
   - `update_lead_info`: nombre, servicio, urgencia, fecha preferida, notas, estado y valor.
   - `notify_owner_and_handoff`: marca el lead (`QUALIFIED`, `HANDOFF` o `BOOKED`) y envía el resumen al dueño.
5. La respuesta se envía por WhatsApp y se guarda. Desde la bandeja, el dueño puede **pausar la IA** o escribir a mano; al escribir a mano, la IA se pausa sola para no pisarse.

### Seguridad

- Contraseñas con bcrypt (coste 12) y comparación en tiempo constante, aunque el usuario no exista.
- Sesión JWT firmada en cookie `httpOnly`, `sameSite=lax` y `secure` en producción. El usuario se revalida contra la base de datos en cada petición.
- Aislamiento multi-tenant: un `CLIENT` solo ve su `businessId`, tanto en las páginas como en todas las APIs.
- Firma `X-Twilio-Signature` validada en los webhooks cuando `TWILIO_VALIDATE_SIGNATURE=true`.
- Los webhooks nunca devuelven un 500 a Twilio: capturan los errores, los registran con contexto y responden con TwiML válido.
- Los teléfonos aparecen enmascarados en los logs.

---

## Variables de entorno

Todas están documentadas en [`.env.example`](./.env.example). Resumen:

| Variable | Obligatoria | Descripción |
|---|---|---|
| `DATABASE_URL` | ✅ | Cadena de conexión de PostgreSQL |
| `AUTH_SECRET` | ✅ | Secreto de al menos 32 caracteres para firmar sesiones |
| `APP_URL` | ✅ | URL pública (callbacks de Twilio y validación de firma) |
| `LLM_PROVIDER` | | `anthropic` (por defecto), `openai` o `mock` |
| `ANTHROPIC_API_KEY` / `ANTHROPIC_MODEL` | | Clave y modelo de Anthropic (por defecto `claude-sonnet-5-5`) |
| `ANTHROPIC_SERVER_FALLBACKS` | | `true`: si el modelo rechaza una petición, la API la reintenta en otro modelo |
| `OPENAI_API_KEY` / `OPENAI_MODEL` | | Clave y modelo de OpenAI (por defecto `gpt-4o-mini`) |
| `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` | | Credenciales de Twilio |
| `TWILIO_WHATSAPP_FROM` | | Remitente de WhatsApp (sandbox o compartido) |
| `TWILIO_WHATSAPP_SANDBOX` | | `true`: primer mensaje en texto libre; `false`: plantilla |
| `TWILIO_VALIDATE_SIGNATURE` | | Validar firma de los webhooks (actívala en producción) |
| `TWILIO_SMS_FROM` | | Remitente de SMS alternativo |
| `TWILIO_DRY_RUN` | | `true`: no envía nada real, solo lo registra en el log |
