import type { Business } from "@prisma/client";
import type { BusinessFormValues } from "@/components/business/business-form";

export function toFormValues(b: Business): BusinessFormValues {
  return {
    name: b.name,
    slug: b.slug,
    vertical: b.vertical,
    address: b.address ?? "",
    timezone: b.timezone,
    averageTicketEur: b.averageTicketEur,
    twilioPhoneNumber: b.twilioPhoneNumber ?? "",
    ownerForwardPhone: b.ownerForwardPhone ?? "",
    ownerNotificationWhatsApp: b.ownerNotificationWhatsApp ?? "",
    callMode: b.callMode,
    ringTimeoutSeconds: b.ringTimeoutSeconds,
    aiTone: b.aiTone,
    businessHours: b.businessHours,
    servicesAndPricing: b.servicesAndPricing,
    faqAndRules: b.faqAndRules,
    bookingUrl: b.bookingUrl ?? "",
    whatsappTemplateSid: b.whatsappTemplateSid ?? "",
    smsFallbackEnabled: b.smsFallbackEnabled,
    cooldownMinutes: b.cooldownMinutes,
    isActive: b.isActive,
  };
}
