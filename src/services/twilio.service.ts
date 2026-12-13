import "server-only";
import twilio from "twilio";
import { env } from "@/lib/env";
import { createLogger, maskPhone } from "@/lib/logger";
import { normalizePhone, toWhatsAppAddress } from "@/lib/phone";
import type { MessagingProvider, SendResult, SmsInput, WhatsAppTemplateInput, WhatsAppTextInput } from "@/services/messaging.types";

const log = createLogger("twilio");

/**
 * Códigos de error de Twilio que indican que el canal WhatsApp no está
 * disponible para ese destinatario (no tiene WhatsApp, es un fijo, etc.).
 * https://www.twilio.com/docs/api/errors
 */
const WHATSAPP_CHANNEL_UNAVAILABLE_CODES = new Set([
  63003, // Channel could not find To address
  63024, // Invalid message recipient
  63016, // Fuera de la ventana de 24h (requiere plantilla)
  63032, // User has opted out / unreachable
  21211, // Invalid 'To' phone number
  21614, // 'To' number is not a valid mobile number
  21408, // Permission to send to region not enabled
]);

let client: twilio.Twilio | null = null;

function getClient(): twilio.Twilio | null {
  const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN } = env();
  if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN) return null;
  if (!client) client = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);
  return client;
}

function isDryRun(): boolean {
  const e = env();
  return e.TWILIO_DRY_RUN || !e.TWILIO_ACCOUNT_SID || !e.TWILIO_AUTH_TOKEN;
}

function toResult(err: unknown, whatsapp: boolean): SendResult {
  const e = err as { code?: number; message?: string; status?: number };
  const code = typeof e.code === "number" ? e.code : undefined;
  return {
    ok: false,
    error: e.message ?? "Error desconocido de Twilio",
    code,
    channelUnavailable: whatsapp && (code === undefined ? false : WHATSAPP_CHANNEL_UNAVAILABLE_CODES.has(code)),
  };
}

class TwilioMessagingProvider implements MessagingProvider {
  readonly name = "twilio";

  async sendWhatsAppText(input: WhatsAppTextInput): Promise<SendResult> {
    if (isDryRun()) {
      log.info("[DRY RUN] WhatsApp texto", { to: maskPhone(input.to), body: input.body.slice(0, 120) });
      return { ok: true, sid: null, dryRun: true };
    }
    try {
      const msg = await getClient()!.messages.create({
        from: toWhatsAppAddress(input.from),
        to: toWhatsAppAddress(input.to),
        body: input.body,
        ...(input.statusCallback ? { statusCallback: input.statusCallback } : {}),
      });
      return { ok: true, sid: msg.sid };
    } catch (err) {
      log.warn("Fallo enviando WhatsApp texto", { to: maskPhone(input.to), error: err });
      return toResult(err, true);
    }
  }

  async sendWhatsAppTemplate(input: WhatsAppTemplateInput): Promise<SendResult> {
    if (isDryRun()) {
      log.info("[DRY RUN] WhatsApp plantilla", { to: maskPhone(input.to), contentSid: input.contentSid, variables: input.variables });
      return { ok: true, sid: null, dryRun: true };
    }
    try {
      const msg = await getClient()!.messages.create({
        from: toWhatsAppAddress(input.from),
        to: toWhatsAppAddress(input.to),
        contentSid: input.contentSid,
        contentVariables: JSON.stringify(input.variables),
        ...(input.statusCallback ? { statusCallback: input.statusCallback } : {}),
      });
      return { ok: true, sid: msg.sid };
    } catch (err) {
      log.warn("Fallo enviando plantilla WhatsApp", { to: maskPhone(input.to), error: err });
      return toResult(err, true);
    }
  }

  async sendSms(input: SmsInput): Promise<SendResult> {
    if (isDryRun()) {
      log.info("[DRY RUN] SMS", { to: maskPhone(input.to), body: input.body });
      return { ok: true, sid: null, dryRun: true };
    }
    try {
      const msg = await getClient()!.messages.create({
        from: normalizePhone(input.from),
        to: normalizePhone(input.to),
        body: input.body,
      });
      return { ok: true, sid: msg.sid };
    } catch (err) {
      log.warn("Fallo enviando SMS", { to: maskPhone(input.to), error: err });
      return toResult(err, false);
    }
  }
}

export const messaging: MessagingProvider = new TwilioMessagingProvider();

/** Remitente de WhatsApp: env global (sandbox / número WABA) o el número del negocio. */
export function whatsappSenderFor(business: { twilioPhoneNumber: string | null }): string | null {
  return env().TWILIO_WHATSAPP_FROM ?? business.twilioPhoneNumber ?? null;
}

export function smsSenderFor(business: { twilioPhoneNumber: string | null }): string | null {
  return business.twilioPhoneNumber ?? env().TWILIO_SMS_FROM ?? null;
}

// ─────────────────────────── Webhooks / TwiML ───────────────────────────

export const VoiceResponse = twilio.twiml.VoiceResponse;
export const MessagingResponse = twilio.twiml.MessagingResponse;

export function twimlResponse(xml: string): Response {
  return new Response(xml, { status: 200, headers: { "Content-Type": "text/xml; charset=utf-8" } });
}

/** TwiML de voz seguro para devolver cuando algo falla: nunca un 500 a Twilio. */
export function safeVoiceTwiml(message?: string): Response {
  const vr = new VoiceResponse();
  if (message) vr.say({ language: "es-ES", voice: "Polly.Lucia" }, message);
  vr.hangup();
  return twimlResponse(vr.toString());
}

export function emptyMessagingTwiml(): Response {
  return twimlResponse(new MessagingResponse().toString());
}

/**
 * Lee el cuerpo form-urlencoded de Twilio y valida la firma X-Twilio-Signature
 * si TWILIO_VALIDATE_SIGNATURE=true.
 */
export async function parseTwilioWebhook(req: Request, path: string): Promise<{ valid: boolean; params: Record<string, string> }> {
  const text = await req.text();
  const params: Record<string, string> = {};
  for (const [k, v] of new URLSearchParams(text)) params[k] = v;

  const e = env();
  if (!e.TWILIO_VALIDATE_SIGNATURE) return { valid: true, params };

  const signature = req.headers.get("x-twilio-signature");
  if (!signature || !e.TWILIO_AUTH_TOKEN) {
    log.warn("Webhook sin firma o sin TWILIO_AUTH_TOKEN", { path });
    return { valid: false, params };
  }
  // La URL debe coincidir exactamente con la configurada en Twilio (APP_URL + path + query).
  const query = new URL(req.url).search;
  const url = `${e.APP_URL.replace(/\/$/, "")}${path}${query}`;
  const valid = twilio.validateRequest(e.TWILIO_AUTH_TOKEN, signature, url, params);
  if (!valid) log.warn("Firma de Twilio inválida", { path, url });
  return { valid, params };
}
