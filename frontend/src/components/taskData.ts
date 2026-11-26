import type { TaskStatus } from "../api/client";
import type { BadgeProps } from "../ui/controls";

export const taskStatuses = {
  todo: { label: "К выполнению", tone: "neutral" },
  in_progress: { label: "В работе", tone: "info" },
  done: { label: "Выполнено", tone: "success" },
} satisfies Record<TaskStatus, { label: string; tone: BadgeProps["tone"] }>;

export function isTaskStatus(value: string): value is TaskStatus {
  return Object.hasOwn(taskStatuses, value);
}

export function toInputDate(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  const pad = (part: number, digits = 2) => String(part).padStart(digits, "0");
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const dateFormat = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", year: "numeric" });
const timeFormat = new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit" });
const monthFormat = new Intl.DateTimeFormat("ru-RU", { month: "short" });

export function deadlineDisplay(value: string) {
  const date = new Date(value);
  return {
    day: date.getDate(),
    month: monthFormat.format(date).replace(/\.$/, ""),
    date: dateFormat.format(date).replace(/\s*г\.$/, ""),
    time: timeFormat.format(date),
    past: date.getTime() < Date.now(),
  };
}
