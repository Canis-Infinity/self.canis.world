import { addDays, startOfDay, setHours, subMilliseconds } from "date-fns";
import { categories, type Entry } from "./records";

export const dailyKeys = [
  "mood",
  "sleep",
  "reflection",
  "diet",
  "body",
] as const;
export const periods = ["morning", "noon", "evening", "bedtime"] as const;
type Period = (typeof periods)[number];
export type Reminder = Period | (typeof dailyKeys)[number];
export const schedule = {
  morning: { label: "早上用藥", time: "06:00–12:00" },
  noon: { label: "中午用藥", time: "12:00–18:00" },
  evening: { label: "晚上用藥", time: "18:00–22:00" },
  bedtime: { label: "睡前用藥", time: "22:00–隔天 06:00" },
};
function isPeriod(key: Reminder): key is Period {
  return key in schedule;
}
export function reminderInfo(key: Reminder) {
  if (isPeriod(key))
    return {
      ...categories.medication,
      ...schedule[key],
      period: key,
      kind: "medication" as const,
    };
  return { ...categories[key], kind: key, time: null, period: undefined };
}
export function currentMedication(now: Date) {
  const hour = now.getHours();
  const period: Period =
    hour < 6 || hour >= 22
      ? "bedtime"
      : hour < 12
        ? "morning"
        : hour < 18
          ? "noon"
          : "evening";
  const today = startOfDay(now);
  const from =
    period === "bedtime"
      ? setHours(hour < 6 ? addDays(today, -1) : today, 6)
      : today;
  return { period, from, to: subMilliseconds(addDays(from, 1), 1) };
}
export function pendingReminders(
  enabled: Reminder[],
  now: Date,
  entries: Entry[],
) {
  const result: Reminder[] = dailyKeys.filter((key) => enabled.includes(key));
  const { period, from, to } = currentMedication(now);
  if (
    enabled.includes(period) &&
    !entries.some((entry) => {
      if (entry.kind !== "medication" || entry.data.period !== period)
        return false;
      const at = new Date(entry.occurredAt);
      return at >= from && at <= to;
    })
  )
    result.unshift(period);
  return result;
}
