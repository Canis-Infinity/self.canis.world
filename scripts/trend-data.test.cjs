// Run TypeScript modules with the project's compiler; no extra test dependency.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (module, filename) =>
  module._compile(
    ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    }).outputText,
    filename,
  );
const {
  makeMetrics,
  summarize,
  buckets,
  metricPoints,
} = require("../lib/trend-data.ts");
const at = (day, hour = 12) => new Date(2026, 11, day, hour).toISOString();
let id = 0;
const entry = (kind, data, day = 6, hour = 12) => ({
  id: String(++id),
  kind,
  occurredAt: at(day, hour),
  data,
  note: "",
  title: "",
  images: [],
  version: 1,
});
const entries = [
  entry("mood", { score: 2, scale: 10, selfHarmUrge: 0 }, 6, 9),
  entry(
    "mood",
    { score: 10, scale: 10, selfHarmUrge: 10, suicideUrge: 0 },
    6,
    21,
  ),
  entry("mood", { score: 10, scale: 10 }, 8),
  entry("mood", { score: 3 }, 9),
  entry("diet", { appetite: 3 }),
  entry("sleep", { bedtime: at(5, 23), wakeAt: at(6, 6), quality: 4 }),
  entry("body", { metric: "weight", value: 60, unit: "kg" }),
  entry("body", { metric: "weight", value: 132, unit: "lb" }),
];
const metrics = makeMetrics(entries);
assert.equal(
  metrics[0].samples[3].value,
  6,
  "legacy mood uses ten-point conversion",
);
assert.equal(
  summarize(metrics[1].samples).average,
  5,
  "zero participates; missing urge is excluded",
);
assert.equal(
  summarize(metrics[2].samples).max,
  0,
  "recorded zero is not missing",
);
assert.equal(
  summarize(metrics[0].samples).highs.length,
  2,
  "ties retain all original records",
);
assert.equal(summarize([]), null, "empty summary remains missing");
assert.equal(metrics[3].samples[0].value, 7, "overnight duration");
assert.equal(
  metrics.filter((m) => m.key.startsWith("body:")).length,
  2,
  "units remain separate",
);
const daily = buckets(new Date(2026, 11, 6), new Date(2026, 11, 9), "day");
const points = metricPoints(metrics[0], daily);
assert.equal(points[0].average, 6);
assert.deepEqual(points[0].range, [2, 10], "same-day peak survives averaging");
assert.equal(points[0].spread, 8);
assert.equal(points[1].average, null, "missing day makes a gap");
assert.equal(points[1].range, null);
const hourly = buckets(new Date(2026, 11, 6), new Date(2026, 11, 6), "day");
assert.equal(hourly.keys.length, 24);
assert.equal(metricPoints(metrics[1], hourly)[9].average, 0);
const weekly = buckets(new Date(2026, 11, 8), new Date(2026, 11, 10), "week");
assert.deepEqual(weekly.keys, ["2026-12-06"], "week starts Sunday");
const monthly = buckets(new Date(2026, 10, 30), new Date(2026, 11, 2), "month");
assert.deepEqual(monthly.keys, ["2026-11-01", "2026-12-01"]);
console.log(
  "Trend checks passed: extrema, ties, legacy scores, missing/zero, intervals, sleep and units.",
);
const { trimEmptyEdges, medicationSleepDay } = require("../lib/trend-data.ts");
assert.deepEqual(
  trimEmptyEdges([null, 0, null, 3, null], (v) => v != null),
  [0, null, 3],
);
assert.deepEqual(
  trimEmptyEdges([null, null], (v) => v != null),
  [],
);
const night = entry(
  "sleep",
  { bedtime: at(7, 2), wakeAt: at(7, 9), quality: 3 },
  7,
);
const lateMed = entry(
  "medication",
  { period: "bedtime", status: "taken" },
  7,
  1,
);
const sameNight = medicationSleepDay(lateMed, [night]);
assert.equal(
  sameNight.day,
  "2026-12-06",
  "after-midnight bedtime medication belongs to previous night",
);
assert.equal(sameNight.sleep.id, night.id);
assert.equal(
  lateMed.occurredAt,
  at(7, 1),
  "original timestamp stays untouched",
);
assert.equal(
  medicationSleepDay(
    entry("medication", { period: "bedtime", status: "taken" }, 6, 23),
    [night],
  ).day,
  "2026-12-06",
  "before-midnight and after-midnight belong together",
);
assert.equal(
  medicationSleepDay(lateMed, []).day,
  "2026-12-06",
  "without sleep evidence still use the bedtime day boundary",
);
assert.equal(
  medicationSleepDay(lateMed, [night, { ...night, id: "duplicate" }]).matched,
  false,
  "ambiguous evidence is not guessed",
);
assert.equal(
  medicationSleepDay(
    entry("medication", { period: "morning", status: "taken" }, 7, 1),
    [night],
  ).day,
  "2026-12-07",
  "non-bedtime periods stay unchanged",
);
assert.equal(
  medicationSleepDay(
    entry("medication", { period: "bedtime", status: "taken" }, 7, 3),
    [night],
  ).matched,
  false,
  "medication after falling asleep is not associated",
);
assert.equal(
  medicationSleepDay(
    entry("medication", { period: "bedtime", status: "taken" }, 6, 20),
    [night],
  ).matched,
  false,
  "distant medication is not associated",
);
assert.equal(
  medicationSleepDay(lateMed, [
    entry("sleep", { bedtime: at(7, 2), wakeAt: at(7, 3) }, 7),
  ]).matched,
  true,
  "short sleep is visible for review without changing the day",
);
assert.equal(
  medicationSleepDay(
    entry("medication", { period: "bedtime", status: "taken" }, 7, 12),
    [entry("sleep", { bedtime: at(7, 13), wakeAt: at(7, 18) }, 7)],
  ).matched,
  true,
  "daytime sleep is evidence only; the day is determined separately",
);
console.log("Sparse chart and sleep-linked medication checks passed.");

const example = entry(
  "medication",
  { period: "bedtime", status: "taken" },
  6,
  2,
);
example.occurredAt = new Date(2026, 11, 6, 2, 30).toISOString();
assert.equal(
  medicationSleepDay(example, []).day,
  "2026-12-05",
  "user regression: December 6 at 02:30 belongs to December 5",
);
assert.equal(
  medicationSleepDay(
    entry("medication", { period: "bedtime", status: "taken" }, 6, 6),
    [],
  ).day,
  "2026-12-06",
  "06:00 starts a new day",
);
assert.equal(points[0].minimum, 2);
assert.equal(points[0].maximum, 10);
assert.equal(points[1].minimum, null);

const { visibleMetricPoints } = require("../lib/trend-data.ts");
const sleepQuality = makeMetrics([
  entry("sleep", { bedtime: at(5, 23), wakeAt: at(6, 7), quality: 2 }, 6),
  entry("sleep", { bedtime: at(7, 23), wakeAt: at(8, 7), quality: 3 }, 8),
])[5];
const qualityPoints = visibleMetricPoints(sleepQuality, daily);
assert.deepEqual(
  qualityPoints.map((p) => p.key),
  ["2026-12-06", "2026-12-08"],
  "quality only plots logged sleep dates",
);
assert.deepEqual(
  qualityPoints.map((p) => p.average),
  [2, 3],
  "missing days never become zero quality or no sleep",
);
assert.ok(
  visibleMetricPoints(metrics[0], daily).some((p) => p.average === null),
  "other trends retain internal gaps",
);

const { pendingReminders, dailyKeys, periods } = require("../lib/reminders.ts");
const { meals } = require("../lib/records.ts");
assert.deepEqual(Object.values(meals), [
  "早餐",
  "午餐",
  "晚餐",
  "宵夜",
  "點心",
  "飲料",
]);
const remind = (hour, records = [], enabled = periods) =>
  pendingReminders(enabled, new Date(at(6, hour)), records);
for (const [hour, period] of [
  [0, "bedtime"],
  [5, "bedtime"],
  [6, "morning"],
  [11, "morning"],
  [12, "noon"],
  [17, "noon"],
  [18, "evening"],
  [21, "evening"],
  [22, "bedtime"],
]) {
  assert.deepEqual(remind(hour), [period]);
}
assert.deepEqual(remind(8, [], []), []);
assert.deepEqual(remind(8, [], ["evening"]), []);
assert.deepEqual(
  remind(
    8,
    dailyKeys.map((k) => entry(k, {})),
    dailyKeys,
  ),
  dailyKeys,
);
const med = (day, hour, period = "bedtime", status = "taken") =>
  entry("medication", { period, status }, day, hour);
assert.deepEqual(remind(2, [med(5, 23)]), []);
assert.deepEqual(remind(22, [med(6, 2)]), ["bedtime"]);
assert.deepEqual(remind(12, [med(6, 8, "morning")]), ["noon"]);
assert.deepEqual(
  remind(12, [med(6, 12, "noon", "skipped")], ["noon", "diet"]),
  ["diet"],
);
