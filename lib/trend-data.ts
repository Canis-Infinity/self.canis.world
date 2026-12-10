import {
  addDays,
  addHours,
  addMonths,
  addWeeks,
  endOfDay,
  format,
  isSameDay,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { moodScore, type Entry } from "./records";
export type TrendPeriod = "day" | "week" | "month";
export type Sample = { value: number; at: string; record: Entry };
export type Metric = {
  key: string;
  label: string;
  unit: string;
  min?: number;
  max?: number;
  samples: Sample[];
};
export function summarize(samples: Sample[]) {
  if (!samples.length) return null;
  const min = Math.min(...samples.map((s) => s.value));
  const max = Math.max(...samples.map((s) => s.value));
  return {
    min,
    max,
    average: samples.reduce((sum, s) => sum + s.value, 0) / samples.length,
    lows: samples.filter((s) => s.value === min),
    highs: samples.filter((s) => s.value === max),
    count: samples.length,
  };
}
export function makeMetrics(entries: Entry[]) {
  const metrics: Metric[] = [
    { key: "mood", label: "心情", unit: "/ 10", min: 1, max: 10, samples: [] },
    {
      key: "harm",
      label: "自傷傾向",
      unit: "/ 10",
      min: 0,
      max: 10,
      samples: [],
    },
    {
      key: "suicide",
      label: "自殺傾向",
      unit: "/ 10",
      min: 0,
      max: 10,
      samples: [],
    },
    { key: "sleep", label: "睡眠時長", unit: "小時", min: 0, samples: [] },
    {
      key: "appetite",
      label: "食慾",
      unit: "/ 10",
      min: 1,
      max: 10,
      samples: [],
    },
    {
      key: "quality",
      label: "睡眠品質",
      unit: "/ 5",
      min: 1,
      max: 5,
      samples: [],
    },
  ];
  const add = (key: string, value: number | undefined, record: Entry) => {
    if (value != null && Number.isFinite(value))
      metrics
        .find((m) => m.key === key)!
        .samples.push({ value, at: record.occurredAt, record });
  };
  for (const entry of entries) {
    if (entry.kind === "mood") {
      add("mood", moodScore(entry.data), entry);
      add("harm", entry.data.selfHarmUrge, entry);
      add("suicide", entry.data.suicideUrge, entry);
    }
    if (entry.kind === "diet") add("appetite", entry.data.appetite, entry);
    if (entry.kind === "sleep") {
      add(
        "sleep",
        (new Date(entry.data.wakeAt).getTime() -
          new Date(entry.data.bedtime).getTime()) /
          3600000,
        entry,
      );
      add("quality", entry.data.quality, entry);
    }
    if (entry.kind === "body") {
      const key = `body:${entry.data.metric}:${entry.data.unit}`;
      const labels = {
        weight: "體重",
        temperature: "體溫",
        heartRate: "心率",
        systolic: "收縮壓",
        diastolic: "舒張壓",
        other: "其他身體數據",
      };
      if (!metrics.some((m) => m.key === key))
        metrics.push({
          key,
          label: labels[entry.data.metric],
          unit: entry.data.unit,
          samples: [],
        });
      add(key, entry.data.value, entry);
    }
  }
  return metrics;
}
export function buckets(from: Date, to: Date, period: TrendPeriod) {
  const hourly = period === "day" && isSameDay(from, to);
  const start = (d: Date) =>
    period === "month"
      ? startOfMonth(d)
      : period === "week"
        ? startOfWeek(d, { weekStartsOn: 0 })
        : startOfDay(d);
  const key = (d: Date) =>
    format(hourly ? d : start(d), hourly ? "yyyy-MM-dd HH:00" : "yyyy-MM-dd");
  const result: string[] = [];
  for (
    let d = start(from);
    d <= endOfDay(to);
    d = hourly
      ? addHours(d, 1)
      : period === "month"
        ? addMonths(d, 1)
        : period === "week"
          ? addWeeks(d, 1)
          : addDays(d, 1)
  )
    result.push(key(d));
  return { keys: result, key, hourly };
}
export function metricPoints(
  metric: Metric,
  bucket: ReturnType<typeof buckets>,
) {
  const groups = new Map<string, Sample[]>();
  for (const s of metric.samples) {
    const key = bucket.key(new Date(s.at));
    groups.set(key, [...(groups.get(key) || []), s]);
  }
  return bucket.keys.map((key) => {
    const stats = summarize(groups.get(key) || []);
    return {
      key,
      average: stats?.average ?? null,
      range: stats ? [stats.min, stats.max] : null,
      peak: stats?.max ?? null,
      spread: stats ? stats.max - stats.min : null,
      count: stats?.count ?? 0,
    };
  });
}
