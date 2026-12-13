/**
 * Interfaz de mensajería desacoplada del proveedor.
 * Hoy la implementa Twilio; mañana podría ser 360dialog, Meta Cloud API, Vonage...
 */
export type SendResult =
  | { ok: true; sid: string | null; dryRun?: boolean }
  | { ok: false; error: string; code?: number | string; channelUnavailable: boolean };

export interface WhatsAppTextInput {
  from: string; // E.164 o "whatsapp:+..."
  to: string;
  body: string;
  statusCallback?: string;
}

export interface WhatsAppTemplateInput {
  from: string;
  to: string;
  contentSid: string;
  variables: Record<string, string>;
  statusCallback?: string;
}

export interface SmsInput {
  from: string;
  to: string;
  body: string;
}

export interface MessagingProvider {
  readonly name: string;
  sendWhatsAppText(input: WhatsAppTextInput): Promise<SendResult>;
  sendWhatsAppTemplate(input: WhatsAppTemplateInput): Promise<SendResult>;
  sendSms(input: SmsInput): Promise<SendResult>;
}
