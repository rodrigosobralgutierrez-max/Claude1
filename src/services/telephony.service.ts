import "server-only";
import type { Business, CallStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/env";
import { isAnonymousCaller, normalizePhone } from "@/lib/phone";
import { VoiceResponse } from "@/services/twilio.service";

export const MISSED_DIAL_STATUSES = ["no-answer", "busy", "failed", "canceled"] as const;

export const CONDITIONAL_REDIRECT_MESSAGE =
  "Hola, en este momento estamos atendiendo a otro cliente. Te acabamos de enviar un WhatsApp para ayudarte ahora mismo.";

export async function findBusinessByTwilioNumber(to: string): Promise<Business | null> {
  const phone = normalizePhone(to);
  if (!phone) return null;
  return db.business.findUnique({ where: { twilioPhoneNumber: phone } });
}

export function mapDialStatus(dialStatus: string | undefined): CallStatus {
  switch (dialStatus) {
    case "completed":
    case "answered":
      return "ANSWERED";
    case "busy":
      return "BUSY";
    case "failed":
      return "FAILED";
    case "no-answer":
    case "canceled":
      return "MISSED";
    default:
      return "MISSED";
  }
}

/** Registra la llamada (idempotente por CallSid: Twilio puede reintentar). */
export async function upsertCallLog(params: { business: Business; callSid: string | undefined; from: string; to: string; status: CallStatus; skipReason?: string }) {
  const data = {
    businessId: params.business.id,
    fromPhone: isAnonymousCaller(params.from) ? "anonymous" : normalizePhone(params.from),
    toPhone: normalizePhone(params.to),
    status: params.status,
    rescueSkipReason: params.skipReason ?? null,
  };
  if (!params.callSid) return db.callLog.create({ data });
  return db.callLog.upsert({
    where: { twilioCallSid: params.callSid },
    create: { ...data, twilioCallSid: params.callSid },
    update: { status: params.status },
  });
}

export function buildForwardTwiml(business: Business): string {
  const vr = new VoiceResponse();
  const dial = vr.dial({
    timeout: business.ringTimeoutSeconds,
    action: appUrl("/api/webhooks/twilio/voice-status"),
    method: "POST",
    answerOnBridge: true,
  });
  dial.number(business.ownerForwardPhone!);
  return vr.toString();
}

export function buildConditionalRedirectTwiml(): string {
  const vr = new VoiceResponse();
  vr.say({ language: "es-ES", voice: "Polly.Lucia" }, CONDITIONAL_REDIRECT_MESSAGE);
  vr.hangup();
  return vr.toString();
}

export function buildMissedAfterDialTwiml(): string {
  const vr = new VoiceResponse();
  vr.say({ language: "es-ES", voice: "Polly.Lucia" }, "Ahora mismo no podemos atenderte. Te acabamos de enviar un WhatsApp para ayudarte enseguida. ¡Gracias!");
  vr.hangup();
  return vr.toString();
}
