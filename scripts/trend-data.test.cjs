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
