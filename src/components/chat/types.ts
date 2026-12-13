export type ChatMessage = {
  id: string;
  direction: "INBOUND" | "OUTBOUND";
  sender: "CUSTOMER" | "AI" | "HUMAN" | "SYSTEM";
  body: string;
  createdAt: string;
};

export type LeadData = {
  id: string;
  phone: string;
  customerName: string | null;
  serviceNeeded: string | null;
  urgency: "LOW" | "MEDIUM" | "HIGH";
  preferredSchedule: string | null;
  estimatedValueEur: number | null;
  status: "NEW" | "QUALIFYING" | "QUALIFIED" | "HANDOFF" | "BOOKED" | "LOST";
  notes: string | null;
  ownerNotified: boolean;
  ownerNotifiedAt: string | null;
  createdAt: string;
};

export type ConversationDetail = {
  id: string;
  channel: "WHATSAPP" | "SMS" | "SIMULATOR";
  aiPaused: boolean;
  businessId: string;
  lead: LeadData;
  business: { id: string; name: string; averageTicketEur: number; timezone: string };
  messages: ChatMessage[];
};
