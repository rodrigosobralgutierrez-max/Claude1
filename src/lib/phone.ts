/**
 * Utilidades de teléfono para España (E.164).
 */
const ANONYMOUS_VALUES = new Set(["", "anonymous", "restricted", "unknown", "private", "unavailable", "+266696687", "+86282452253", "+7378742833", "+2562533"]);

export function stripChannelPrefix(value: string): string {
  return value.replace(/^(whatsapp|sms):/i, "").trim();
}

/** Normaliza a E.164. Asume España (+34) si son 9 dígitos. */
export function normalizePhone(raw?: string | null): string {
  if (!raw) return "";
  let v = stripChannelPrefix(raw).replace(/[\s\-().]/g, "");
  if (v.startsWith("00")) v = `+${v.slice(2)}`;
  if (/^[6789]\d{8}$/.test(v)) v = `+34${v}`;
  if (/^34[6789]\d{8}$/.test(v)) v = `+${v}`;
  return v;
}

export function isAnonymousCaller(raw?: string | null): boolean {
  if (!raw) return true;
  const v = stripChannelPrefix(raw).toLowerCase();
  if (ANONYMOUS_VALUES.has(v)) return true;
  return !/^\+?\d{6,15}$/.test(v.replace(/[\s\-]/g, ""));
}

/** Los fijos españoles empiezan por 8 o 9: no tienen WhatsApp normalmente. */
export function isSpanishLandline(phone: string): boolean {
  return /^\+34[89]\d{8}$/.test(phone);
}

export function toWhatsAppAddress(phone: string): string {
  return phone.startsWith("whatsapp:") ? phone : `whatsapp:${normalizePhone(phone)}`;
}

export function waMeLink(phone: string, text?: string): string {
  const digits = normalizePhone(phone).replace(/\D/g, "");
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export function formatPhoneEs(phone?: string | null): string {
  if (!phone) return "—";
  const p = normalizePhone(phone);
  const m = p.match(/^\+34(\d{3})(\d{3})(\d{3})$/);
  return m ? `+34 ${m[1]} ${m[2]} ${m[3]}` : p;
}
