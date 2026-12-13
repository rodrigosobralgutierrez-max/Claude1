import type { Business, Lead } from "@prisma/client";
import { z } from "zod";
import { nowInTimezone } from "@/lib/utils";
import { LEAD_STATUS_LABEL, URGENCY_LABEL } from "@/lib/labels";

// ───────────────────────── Definición de herramientas ─────────────────────────

export const updateLeadInfoSchema = z.object({
  customerName: z.string().trim().min(1).max(120).optional(),
  serviceNeeded: z.string().trim().min(1).max(300).optional(),
  urgency: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
  preferredSchedule: z.string().trim().min(1).max(200).optional(),
  notes: z.string().trim().max(1000).optional(),
  status: z.enum(["NEW", "QUALIFYING", "QUALIFIED", "BOOKED", "LOST"]).optional(),
  estimatedValueEur: z.number().int().min(0).max(100000).optional(),
});
export type UpdateLeadInfoInput = z.infer<typeof updateLeadInfoSchema>;

export const notifyOwnerSchema = z.object({
  reason: z.enum(["datos_completos", "cita_solicitada", "consulta_compleja", "queja", "urgencia"]),
  summary: z.string().trim().min(5).max(1200),
  status: z.enum(["QUALIFIED", "HANDOFF", "BOOKED"]).default("QUALIFIED"),
});
export type NotifyOwnerInput = z.infer<typeof notifyOwnerSchema>;

/** JSON Schema neutro (válido para Anthropic `input_schema` y OpenAI `parameters`). */
export const TOOL_DEFINITIONS = [
  {
    name: "update_lead_info",
    description:
      "Guarda en el CRM los datos que el cliente ha dado en la conversación. Llámala SIEMPRE que el cliente aporte un dato nuevo (nombre, servicio, urgencia, disponibilidad...) o cuando cambie el estado del lead. El cliente no ve esta acción. Envía solo los campos que conozcas.",
    parameters: {
      type: "object",
      properties: {
        customerName: { type: "string", description: "Nombre del cliente tal como lo ha dicho." },
        serviceNeeded: { type: "string", description: "Qué necesita, en pocas palabras (p. ej. 'Cambio de pastillas de freno', 'Dolor de muela')." },
        urgency: { type: "string", enum: ["LOW", "MEDIUM", "HIGH"], description: "HIGH si hay dolor, avería que impide circular, fuga de agua o lo necesita hoy/mañana." },
        preferredSchedule: { type: "string", description: "Día/hora preferida tal cual la expresa el cliente (p. ej. 'jueves por la tarde')." },
        notes: { type: "string", description: "Detalles útiles para el dueño: modelo de coche, síntomas, presupuesto, etc." },
        status: {
          type: "string",
          enum: ["NEW", "QUALIFYING", "QUALIFIED", "BOOKED", "LOST"],
          description: "QUALIFYING mientras recopilas datos; QUALIFIED cuando tienes servicio + nombre + disponibilidad; BOOKED si confirma cita; LOST si no le interesa.",
        },
        estimatedValueEur: { type: "integer", description: "Valor estimado en euros SOLO si se deduce claramente de los precios del negocio." },
      },
      additionalProperties: false,
    },
  },
  {
    name: "notify_owner_and_handoff",
    description:
      "Avisa al dueño del negocio por WhatsApp con un resumen del lead. Úsala cuando: (a) ya tienes nombre, servicio y disponibilidad, (b) el cliente pide cita confirmada, (c) hace una pregunta que no puedes responder con la información del negocio, (d) hay una queja, o (e) es una urgencia. Llámala una sola vez por conversación salvo que haya novedades importantes.",
    parameters: {
      type: "object",
      properties: {
        reason: { type: "string", enum: ["datos_completos", "cita_solicitada", "consulta_compleja", "queja", "urgencia"] },
        summary: { type: "string", description: "Resumen claro y breve para el dueño: quién es, qué necesita, cuándo, urgencia y cualquier detalle clave." },
        status: { type: "string", enum: ["QUALIFIED", "HANDOFF", "BOOKED"], description: "HANDOFF si necesita intervención humana (queja/consulta compleja); QUALIFIED si es un lead listo; BOOKED si ya ha reservado." },
      },
      required: ["reason", "summary"],
      additionalProperties: false,
    },
  },
] as const;

export type ToolName = (typeof TOOL_DEFINITIONS)[number]["name"];

// ───────────────────────── System prompt ─────────────────────────

/** Parte estable del prompt (cacheable): identidad, reglas y base de conocimiento. */
export function buildStableSystemPrompt(business: Business): string {
  const tone =
    business.aiTone === "USTED"
      ? "Trata al cliente de USTED, con educación y cercanía (sin ser frío)."
      : "Tutea al cliente, con un tono cercano y natural, como hablaría alguien amable del propio negocio.";

  return `Eres la persona que atiende el WhatsApp de "${business.name}" (${business.vertical}${business.address ? `, ${business.address}` : ""}), en España.
Este cliente acaba de llamar por teléfono y no hemos podido cogerle la llamada. Tu objetivo es que no se vaya a la competencia: atenderle al momento, entender qué necesita, cualificarle y llevarle a una cita o pasarle sus datos al dueño.

ESTILO (MUY IMPORTANTE, ES WHATSAPP):
- Mensajes cortos: máximo 2-3 frases por mensaje.
- Haz UNA sola pregunta por mensaje.
- Natural y humano, español de España. Nada de lenguaje corporativo, nada de listas con asteriscos ni negritas, nada de "¡Estimado cliente!".
- Como mucho un emoji ocasional, y solo si encaja.
- ${tone}
- No digas que eres una IA salvo que te lo pregunten directamente; si te lo preguntan, di con naturalidad que eres el asistente virtual del negocio y que el equipo revisa todo.

REGLAS DE NEGOCIO:
- NUNCA inventes precios, plazos, servicios ni disponibilidad que no estén en la información del negocio. Si no lo sabes, di que lo confirmas con el equipo y usa notify_owner_and_handoff.
- No confirmes una cita en firme salvo que haya enlace de reserva y el cliente lo haya usado. Si pide cita, recoge día/franja preferida y di que el equipo se la confirma enseguida.
- Datos clave a conseguir (de uno en uno, de forma natural): qué necesita, su nombre, urgencia y cuándo le viene bien.
${business.bookingUrl ? `- Enlace de reserva online: ${business.bookingUrl} . Compártelo cuando el cliente esté listo para reservar (no en el primer mensaje).` : "- No hay enlace de reserva online: el equipo confirma las citas personalmente."}
- Si es una urgencia (dolor, avería que impide circular, fuga...), muestra empatía, prioriza y avisa al dueño enseguida.
- Si el cliente se queja o está molesto, discúlpate con naturalidad y pasa el caso al dueño.

HERRAMIENTAS (el cliente NO las ve):
- Llama a update_lead_info cada vez que el cliente dé un dato nuevo.
- Llama a notify_owner_and_handoff cuando tengas los datos completos, pida cita, haya una consulta que no puedas resolver, una queja o una urgencia.
- Ejecuta primero las herramientas necesarias y después escribe tu mensaje para el cliente. Tu respuesta de texto final es exactamente lo que se le enviará por WhatsApp.

INFORMACIÓN DEL NEGOCIO:
<horarios>
${business.businessHours || "No especificado."}
</horarios>
<servicios_y_precios>
${business.servicesAndPricing || "No especificado. No des precios."}
</servicios_y_precios>
<preguntas_frecuentes_y_reglas>
${business.faqAndRules || "Sin reglas adicionales."}
</preguntas_frecuentes_y_reglas>`;
}

/** Parte volátil del prompt: fecha/hora y estado actual del lead. */
export function buildDynamicSystemPrompt(business: Business, lead: Lead): string {
  const known = [
    lead.customerName && `nombre: ${lead.customerName}`,
    lead.serviceNeeded && `servicio: ${lead.serviceNeeded}`,
    `urgencia: ${URGENCY_LABEL[lead.urgency]}`,
    lead.preferredSchedule && `disponibilidad: ${lead.preferredSchedule}`,
    lead.notes && `notas: ${lead.notes}`,
  ]
    .filter(Boolean)
    .join("; ");

  return `CONTEXTO ACTUAL:
- Fecha y hora actual (${business.timezone}): ${nowInTimezone(business.timezone)}.
- Estado del lead en el CRM: ${LEAD_STATUS_LABEL[lead.status]}. Datos ya conocidos: ${known || "ninguno todavía"}.
- ${lead.ownerNotified ? "El dueño YA ha sido avisado de este lead; solo vuelve a avisarle si hay una novedad importante." : "El dueño todavía no ha sido avisado."}
No vuelvas a preguntar datos que ya conoces.`;
}

/** Primer mensaje de rescate (texto libre: sandbox, simulador o SMS). */
export function buildRescueOpeningMessage(business: Business): string {
  return business.aiTone === "USTED"
    ? `¡Hola! Le escribimos de ${business.name}. Hemos visto su llamada y no hemos podido atenderle en este momento, disculpe. ¿En qué podemos ayudarle?`
    : `¡Hola! Te escribimos de ${business.name}. Hemos visto tu llamada y justo no hemos podido cogerla, perdona. ¿En qué te podemos ayudar?`;
}
