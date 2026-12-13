import { after } from "next/server";
import { createLogger, maskPhone } from "@/lib/logger";
import { isAnonymousCaller } from "@/lib/phone";
import { parseTwilioWebhook, safeVoiceTwiml, twimlResponse } from "@/services/twilio.service";
import {
  buildConditionalRedirectTwiml,
  buildForwardTwiml,
  findBusinessByTwilioNumber,
  upsertCallLog,
} from "@/services/telephony.service";
import { triggerMissedCallRescue } from "@/services/rescue.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const log = createLogger("webhook:voice");

/**
 * Llamada entrante al número de Twilio.
 * - FORWARD_FIRST: <Dial> al teléfono del dueño; el resultado llega a /voice-status.
 * - CONDITIONAL_REDIRECT: la llamada ya viene desviada (perdida): <Say> + rescate inmediato.
 */
export async function POST(req: Request) {
  try {
    const { valid, params } = await parseTwilioWebhook(req, "/api/webhooks/twilio/voice");
    if (!valid) return new Response("Firma no válida", { status: 403 });

    const from = params.From ?? "";
    const to = params.To ?? params.Called ?? "";
    // En desvío condicional, "To" suele ser el número Twilio y "ForwardedFrom" el móvil del dueño.
    const business = await findBusinessByTwilioNumber(to);
    if (!business) {
      log.warn("Llamada a un número sin negocio asociado", { to });
      return safeVoiceTwiml("Lo sentimos, este número no está disponible en este momento.");
    }

    const anonymous = isAnonymousCaller(from);
    log.info("Llamada entrante", { business: business.slug, from: maskPhone(from), mode: business.callMode, anonymous, callSid: params.CallSid });

    if (business.callMode === "FORWARD_FIRST" && business.ownerForwardPhone) {
      await upsertCallLog({ business, callSid: params.CallSid, from, to, status: "FORWARDING" });
      return twimlResponse(buildForwardTwiml(business));
    }

    // CONDITIONAL_REDIRECT (o FORWARD_FIRST sin teléfono de desvío): la llamada ya es perdida.
    const skipReason = anonymous ? "anonymous" : !business.isActive ? "inactive" : undefined;
    const callLog = await upsertCallLog({ business, callSid: params.CallSid, from, to, status: skipReason ? "IGNORED" : "MISSED", skipReason });

    if (!skipReason) {
      // Respondemos TwiML al instante y disparamos el rescate en segundo plano.
      after(async () => {
        await triggerMissedCallRescue({ business, callLog, callerPhone: from });
      });
    }
    return twimlResponse(buildConditionalRedirectTwiml());
  } catch (err) {
    log.error("Error procesando webhook de voz", { error: err });
    return safeVoiceTwiml("Lo sentimos, ha ocurrido un error. Inténtalo de nuevo más tarde.");
  }
}
