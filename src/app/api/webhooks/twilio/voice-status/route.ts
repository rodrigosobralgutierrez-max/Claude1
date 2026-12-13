import { after } from "next/server";
import { db } from "@/lib/db";
import { createLogger, maskPhone } from "@/lib/logger";
import { isAnonymousCaller } from "@/lib/phone";
import { parseTwilioWebhook, safeVoiceTwiml, twimlResponse, VoiceResponse } from "@/services/twilio.service";
import { MISSED_DIAL_STATUSES, buildMissedAfterDialTwiml, findBusinessByTwilioNumber, mapDialStatus, upsertCallLog } from "@/services/telephony.service";
import { triggerMissedCallRescue } from "@/services/rescue.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const log = createLogger("webhook:voice-status");

/** Resultado del <Dial> en modo FORWARD_FIRST. */
export async function POST(req: Request) {
  try {
    const { valid, params } = await parseTwilioWebhook(req, "/api/webhooks/twilio/voice-status");
    if (!valid) return new Response("Firma no válida", { status: 403 });

    const dialStatus = params.DialCallStatus;
    const from = params.From ?? "";
    const to = params.To ?? params.Called ?? "";
    const business = await findBusinessByTwilioNumber(to);
    if (!business) {
      log.warn("voice-status sin negocio", { to });
      return safeVoiceTwiml();
    }

    const status = mapDialStatus(dialStatus);
    const isMissed = (MISSED_DIAL_STATUSES as readonly string[]).includes(dialStatus ?? "");
    const anonymous = isAnonymousCaller(from);

    const callLog = await upsertCallLog({ business, callSid: params.CallSid, from, to, status: isMissed && anonymous ? "IGNORED" : status });
    await db.callLog.update({ where: { id: callLog.id }, data: { dialCallStatus: dialStatus ?? null } });

    log.info("Resultado del desvío", { business: business.slug, from: maskPhone(from), dialStatus });

    if (!isMissed) {
      const vr = new VoiceResponse();
      vr.hangup();
      return twimlResponse(vr.toString());
    }

    if (!anonymous) {
      after(async () => {
        await triggerMissedCallRescue({ business, callLog, callerPhone: from });
      });
    } else {
      await db.callLog.update({ where: { id: callLog.id }, data: { rescueSkipReason: "anonymous" } });
    }
    return twimlResponse(buildMissedAfterDialTwiml());
  } catch (err) {
    log.error("Error procesando voice-status", { error: err });
    return safeVoiceTwiml();
  }
}
