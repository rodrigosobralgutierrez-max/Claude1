import { z } from "zod";

const e164 = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{6,14}$/, "Usa formato internacional, p. ej. +34612345678");

const optionalE164 = z
  .union([e164, z.literal(""), z.null()])
  .optional()
  .transform((v) => (v ? v : null));

const optionalText = z
  .union([z.string().trim(), z.null()])
  .optional()
  .transform((v) => (v ? v : null));

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Correo no válido"),
  password: z.string().min(1, "Introduce tu contraseña"),
});

export const businessKnowledgeSchema = z.object({
  aiTone: z.enum(["TUTEO", "USTED"]),
  businessHours: z.string().max(4000).default(""),
  servicesAndPricing: z.string().max(12000).default(""),
  faqAndRules: z.string().max(8000).default(""),
  bookingUrl: z
    .union([z.string().trim().url("URL no válida"), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v ? v : null)),
});

export const businessBaseSchema = z.object({
  name: z.string().trim().min(2, "Nombre demasiado corto").max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{2,60}$/, "Solo minúsculas, números y guiones")
    .optional(),
  vertical: z.string().trim().min(2).max(60),
  address: optionalText,
  timezone: z.string().trim().default("Europe/Madrid"),
  averageTicketEur: z.coerce.number().int().min(0).max(100000),
  twilioPhoneNumber: optionalE164,
  ownerForwardPhone: optionalE164,
  ownerNotificationWhatsApp: optionalE164,
  callMode: z.enum(["FORWARD_FIRST", "CONDITIONAL_REDIRECT"]),
  ringTimeoutSeconds: z.coerce.number().int().min(5).max(60).default(15),
  whatsappTemplateSid: z
    .union([z.string().trim().regex(/^HX[0-9a-fA-F]{32}$/, "El ContentSid empieza por HX y tiene 34 caracteres"), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v ? v : null)),
  smsFallbackEnabled: z.boolean().default(true),
  cooldownMinutes: z.coerce.number().int().min(0).max(10080).default(120),
  isActive: z.boolean().default(true),
});

export const businessSchema = businessBaseSchema.merge(businessKnowledgeSchema);

export const businessCreateSchema = businessSchema.extend({
  clientUser: z
    .object({
      name: z.string().trim().min(2).max(120),
      email: z.string().trim().toLowerCase().email("Correo no válido"),
      password: z.string().min(8, "Mínimo 8 caracteres"),
    })
    .optional()
    .nullable(),
});

export const businessUpdateSchema = businessSchema.partial();

export const leadUpdateSchema = z.object({
  status: z.enum(["NEW", "QUALIFYING", "QUALIFIED", "HANDOFF", "BOOKED", "LOST"]).optional(),
  customerName: optionalText,
  serviceNeeded: optionalText,
  urgency: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
  preferredSchedule: optionalText,
  notes: optionalText,
  estimatedValueEur: z
    .union([z.coerce.number().int().min(0).max(100000), z.null()])
    .optional(),
});

export const manualMessageSchema = z.object({
  body: z.string().trim().min(1, "Escribe un mensaje").max(1600),
});

export const conversationPatchSchema = z.object({
  aiPaused: z.boolean().optional(),
  isClosed: z.boolean().optional(),
});

export const simulatorStartSchema = z.object({
  businessId: z.string().min(1),
  callerPhone: z.union([e164, z.literal("")]).optional(),
});

export const simulatorMessageSchema = z.object({
  conversationId: z.string().min(1),
  body: z.string().trim().min(1).max(1600),
});

export const rangeSchema = z.enum(["7d", "30d", "all"]).default("30d");
