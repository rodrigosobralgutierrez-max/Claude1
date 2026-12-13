import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const eur = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

export function formatEur(value: number): string {
  return eur.format(value);
}

export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function formatDateTimeEs(date: Date | string, timeZone = "Europe/Madrid"): string {
  return new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(date));
}

export function formatTimeShortEs(date: Date | string, timeZone = "Europe/Madrid"): string {
  const d = new Date(date);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  return new Intl.DateTimeFormat("es-ES", sameDay ? { hour: "2-digit", minute: "2-digit", timeZone } : { day: "2-digit", month: "short", timeZone }).format(d);
}

/** Fecha y hora actual legible en la zona del negocio (para el prompt de la IA). */
export function nowInTimezone(timeZone = "Europe/Madrid"): string {
  return new Intl.DateTimeFormat("es-ES", { weekday: "long", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone }).format(new Date());
}
