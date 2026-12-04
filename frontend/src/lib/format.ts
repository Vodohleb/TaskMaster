import { format, formatDistanceToNowStrict, isToday, isTomorrow } from "date-fns";
import { ru } from "date-fns/locale";

import type { TaskPriority, UserRole } from "@/types/api";

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: "Низкий",
  medium: "Средний",
  high: "Высокий",
};

export const PRIORITY_PLURAL_LABELS: Record<TaskPriority, string> = {
  low: "Низких",
  medium: "Средних",
  high: "Высоких",
};

export const PRIORITY_BADGE: Record<TaskPriority, "low" | "medium" | "high"> = {
  low: "low",
  medium: "medium",
  high: "high",
};

/** Единый порядок приоритетов для форм и статистики. */
export const PRIORITY_ORDER: TaskPriority[] = ["high", "medium", "low"];

export const ROLE_LABELS: Record<UserRole, string> = {
  user: "Пользователь",
  admin: "Администратор",
};

/** Вариант бейджа для роли: типобезопасная замена инлайновым тернарникам. */
export const ROLE_BADGE: Record<UserRole, "admin" | "secondary"> = {
  user: "secondary",
  admin: "admin",
};

export function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDateTime(value: string | null | undefined): string {
  const date = parseDate(value);
  if (!date) return "—";
  return format(date, "d MMM yyyy, HH:mm", { locale: ru });
}

export function formatSmartDate(value: string | null | undefined): string {
  const date = parseDate(value);
  if (!date) return "—";
  if (isToday(date)) return `Сегодня, ${format(date, "HH:mm")}`;
  if (isTomorrow(date)) return `Завтра, ${format(date, "HH:mm")}`;
  return format(date, "d MMM, HH:mm", { locale: ru });
}

export function formatRelative(value: string | null | undefined): string {
  const date = parseDate(value);
  if (!date) return "";
  return formatDistanceToNowStrict(date, { locale: ru, addSuffix: true });
}

/** ISO-строка из бэкенда -> значение для <input type="datetime-local">. */
export function toDateTimeLocalValue(value: string | null | undefined): string {
  const date = parseDate(value);
  if (!date) return "";
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

/** Значение <input type="datetime-local"> -> ISO-строка для API. */
export function fromDateTimeLocalValue(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}
