"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { endOfDay, startOfDay, addDays } from "date-fns";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from "@/components/ui/chart";
import { getEntries } from "@/lib/api";
import {
  dateLabel,
  dayKey,
  formatSleepDuration,
  medicationPeriods,
  type Entry,
} from "@/lib/records";
import {
  buckets,
  makeMetrics,
  metricPoints,
  summarize,
  trimEmptyEdges,
  medicationSleepDay,
  type Metric,
  type Sample,
  type TrendPeriod,
} from "@/lib/trend-data";
import { RecordContent } from "./record-content";
export type { TrendPeriod } from "@/lib/trend-data";
const colors = {
  blue: "#3b82f6",
  teal: "#14b8a6",
  orange: "#f59e0b",
  purple: "#a78bfa",
};
const scoreText = (n: number) => Number(n.toFixed(1)).toString();
function valueText(m: Metric, n: number) {
  return m.key === "sleep"
    ? formatSleepDuration(n)
    : `${scoreText(n)} ${m.unit}`;
}
function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Card className="min-w-0 gap-4">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
function NoData() {
  return (
    <p className="flex h-64 items-center justify-center text-sm text-muted-foreground">
      這段時間尚無紀錄
    </p>
  );
}
function Extremes({
  metric,
  onInspect,
}: {
  metric: Metric;
  onInspect: (s: Sample[]) => void;
}) {
  const stats = summarize(metric.samples);
  if (!stats) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {(
        [
          ["最低", stats.min, stats.lows],
          ["最高", stats.max, stats.highs],
        ] as const
      ).map(([label, value, samples]) => (
        <Button
          key={label}
          variant="link"
          className="h-auto max-w-full whitespace-normal p-0 text-xs text-muted-foreground"
          title={`${dateLabel(samples[0].at)} · 共 ${samples.length} 筆`}
          onClick={() => onInspect([...samples])}
        >
          {label} {valueText(metric, value)}
        </Button>
      ))}
    </div>
  );
}
function MetricChart({
  metric,
  bucket,
  onInspect,
}: {
  metric: Metric;
  bucket: ReturnType<typeof buckets>;
  onInspect: (s: Sample[]) => void;
}) {
  const data = trimEmptyEdges(metricPoints(metric, bucket), (p) => p.count > 0);
  const stats = summarize(metric.samples);
  if (!stats) return null;
  const color = metric.key === "appetite" ? colors.teal : colors.blue;
  const config = {
    average: { label: "平均", color },
    range: { label: "最低–最高", color },
  };
  return (
    <Panel
      title={`${metric.label}${metric.key === "sleep" ? "" : "趨勢"}`}
      description={`${metric.unit} · 平均與最低–最高範圍`}
    >
      {!stats ? (
        <NoData />
      ) : (
        <>
          <ChartContainer
            config={config}
            className="h-56 w-full"
            aria-label={`${metric.label}趨勢圖`}
          >
            <ComposedChart
              accessibilityLayer
              data={data}
              margin={{ top: 28, right: 24, left: -15 }}
            >
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="key"
                tickLine={false}
                axisLine={false}
                minTickGap={32}
                tickFormatter={(s) =>
                  bucket.hourly ? s.slice(11) : s.slice(5)
                }
              />
              <YAxis
                domain={[metric.min ?? "auto", metric.max ?? "auto"]}
                tickLine={false}
                axisLine={false}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    formatter={(value, name, item) => (
                      <div className="flex w-full justify-between gap-4">
                        <span>
                          {config[name as keyof typeof config]?.label}
                        </span>
                        <span>
                          {Array.isArray(value)
                            ? value
                                .map((v) => valueText(metric, Number(v)))
                                .join(" – ")
                            : valueText(metric, Number(value))}{" "}
                          · {item.payload.count} 筆
                        </span>
                      </div>
                    )}
                  />
                }
              />
              <ChartLegend content={<ChartLegendContent />} />
              <Area
                dataKey="range"
                stroke="none"
                fill={color}
                fillOpacity={0.14}
                connectNulls={false}
                isAnimationActive={false}
              />
              {metric.key === "sleep" ? (
                <Bar
                  dataKey="average"
                  fill={color}
                  maxBarSize={24}
                  radius={[3, 3, 0, 0]}
                  isAnimationActive={false}
                />
              ) : (
                <Line
                  dataKey="average"
                  stroke={color}
                  strokeWidth={2}
                  dot={{ r: 2 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              )}
              <ReferenceDot
                x={bucket.key(new Date(stats.highs[0].at))}
                y={stats.max}
                r={4}
                fill={color}
                stroke="var(--background)"
              />
            </ComposedChart>
          </ChartContainer>
          <Extremes metric={metric} onInspect={onInspect} />
        </>
      )}
    </Panel>
  );
}
export function MoodTrend({
  rangeFrom,
  rangeTo,
  search,
  period,
  onPeriodChange,
  revision,
}: {
  rangeFrom: Date;
  rangeTo: Date;
  search: string;
  period: TrendPeriod;
  onPeriodChange: (value: TrendPeriod) => void;
  revision: number;
}) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [sleepContext, setSleepContext] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(false),
    [retry, setRetry] = useState(0);
  const [inspect, setInspect] = useState<Sample[] | null>(null);
  const [medPage, setMedPage] = useState(0);
  const from = startOfDay(rangeFrom).toISOString(),
    to = endOfDay(rangeTo).toISOString();
  useEffect(() => {
    const abort = new AbortController();
    setLoading(true);
    setError(false);
    setInspect(null);
    setMedPage(0);
    Promise.all([
      getEntries(
        abort.signal,
        new URLSearchParams({
          from,
          to,
          q: search,
          kind: "journal",
          sort: "asc",
        }).toString(),
      ),
      getEntries(
        abort.signal,
        new URLSearchParams({
          from: addDays(new Date(from), -2).toISOString(),
          to: addDays(new Date(to), 2).toISOString(),
          kind: "sleep",
          sort: "asc",
        }).toString(),
      ),
    ])
      .then(([result, sleeps]) => {
        if (!abort.signal.aborted) {
          setEntries(result);
          setSleepContext(sleeps);
        }
      })
      .catch(() => {
        if (!abort.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [from, to, search, revision, retry]);
  const metrics = useMemo(() => makeMetrics(entries), [entries]);
  const bucket = useMemo(
    () => buckets(new Date(from), new Date(to), period),
    [from, to, period],
  );
  const medication = entries.filter((e) => e.kind === "medication");
  const medicationDays = new Map(
    medication.map((e) => [e.id, medicationSleepDay(e, sleepContext)]),
  );
  const daily = [
    ...new Set(medication.map((e) => medicationDays.get(e.id)!.day)),
  ].sort();
  useEffect(() => {
    setMedPage(Math.max(0, Math.ceil(daily.length / 7) - 1));
  }, [entries, sleepContext]);
  const harm = metrics[1],
    suicide = metrics[2];
  const harmPoints = metricPoints(harm, bucket),
    suicidePoints = metricPoints(suicide, bucket);
  const riskData = trimEmptyEdges(
    harmPoints.map((p, i) => ({
      key: p.key,
      harm: p.peak,
      suicide: suicidePoints[i].peak,
    })),
    (p) => p.harm != null || p.suicide != null,
  );
  const riskConfig = {
    harm: { label: "自傷傾向峰值", color: colors.orange },
    suicide: { label: "自殺傾向峰值", color: colors.purple },
  };
  const events = entries.filter(
    (e) => e.kind === "mood" && (e.data.selfHarmed || e.data.suicideAttempted),
  );
  const distribution = Array.from({ length: 10 }, (_, i) => ({
    key: String(i + 1),
    mood: metrics[0].samples.filter((s) => s.value === i + 1).length,
    appetite: metrics[4].samples.filter((s) => s.value === i + 1).length,
  }));
  const moodPoints = metricPoints(metrics[0], bucket);
  const appetitePoints = metricPoints(metrics[4], bucket);
  const medDays = daily.slice(medPage * 7, medPage * 7 + 7);
  const behavior = (entry: Entry) =>
    entry.kind === "mood"
      ? [entry.data.selfHarmed && "自傷", entry.data.suicideAttempted && "自殺"]
          .filter(Boolean)
          .join("、")
      : "";
  if (loading)
    return (
      <div className="space-y-5" role="status" aria-label="正在讀取圖表">
        <div className="grid items-start gap-5 lg:grid-cols-2">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-80" />
          ))}
        </div>
      </div>
    );
  if (error)
    return (
      <Panel title="暫時無法讀取圖表">
        <Button variant="outline" onClick={() => setRetry((n) => n + 1)}>
          重新載入
        </Button>
      </Panel>
    );
  if (
    !metrics.some((m) => m.samples.length) &&
    !medication.length &&
    !events.length
  )
    return null;
  return (
    <section className="space-y-5" aria-label="狀態統計與圖表">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">狀態趨勢</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            已記錄 {new Set(entries.map((e) => dayKey(e.occurredAt))).size} 天 ·
            完整篩選結果 ·{" "}
            {bucket.hourly
              ? "每小時"
              : period === "week"
                ? "每週（日開始）"
                : period === "month"
                  ? "每月"
                  : "每日"}
            彙整
          </p>
        </div>
        <Tabs
          value={period}
          onValueChange={(v) => onPeriodChange(v as TrendPeriod)}
        >
          <TabsList variant="line" aria-label="圖表彙整粒度">
            {(
              [
                ["day", "日"],
                ["week", "週"],
                ["month", "月"],
              ] as const
            ).map(([v, l]) => (
              <TabsTrigger key={v} value={v}>
                {l}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>
      <p className="text-xs text-muted-foreground">
        分數標示 / 10；睡眠品質為 / 5。空白代表未記錄，不當成
        0。點選最低／最高可查看時間與原始紀錄。
      </p>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <MetricChart
          metric={metrics[0]}
          bucket={bucket}
          onInspect={setInspect}
        />
        {(harm.samples.length > 0 ||
          suicide.samples.length > 0 ||
          events.length > 0) && (
          <Panel
            title="自傷與自殺傾向"
            description="/ 10 · 顯示各時段最高值；底部圓點標記有行為紀錄的時段"
          >
            {!harm.samples.length && !suicide.samples.length ? (
              <NoData />
            ) : (
              <ChartContainer
                config={riskConfig}
                className="h-56 w-full"
                aria-label="自傷與自殺傾向峰值圖"
              >
                <ComposedChart
                  accessibilityLayer
                  data={riskData}
                  margin={{ top: 28, right: 24, left: -15 }}
                >
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="key"
                    tickLine={false}
                    axisLine={false}
                    minTickGap={32}
                    tickFormatter={(s) =>
                      bucket.hourly ? s.slice(11) : s.slice(5)
                    }
                  />
                  <YAxis
                    domain={[0, 10]}
                    ticks={[0, 2, 4, 6, 8, 10]}
                    tickLine={false}
                    axisLine={false}
                  />
                  <ChartTooltip
                    content={
                      <ChartTooltipContent
                        formatter={(value, name) => (
                          <span>
                            {riskConfig[name as keyof typeof riskConfig].label}
                            ：{scoreText(Number(value))} / 10
                          </span>
                        )}
                      />
                    }
                  />
                  <ChartLegend content={<ChartLegendContent />} />
                  {[
                    ...new Set(
                      events.map((e) => bucket.key(new Date(e.occurredAt))),
                    ),
                  ].map((key) => (
                    <ReferenceDot
                      key={`event-${key}`}
                      x={key}
                      y={0}
                      r={5}
                      fill="var(--background)"
                      stroke="var(--foreground)"
                    />
                  ))}
                  {[harm, suicide].map((metric, i) => {
                    const stats = summarize(metric.samples);
                    return (
                      stats && (
                        <ReferenceDot
                          key={metric.key}
                          x={bucket.key(new Date(stats.highs[0].at))}
                          y={stats.max}
                          r={4}
                          fill={i === 0 ? colors.orange : colors.purple}
                          stroke="var(--background)"
                        />
                      )
                    );
                  })}
                  {(["harm", "suicide"] as const)
                    .filter(
                      (key) => (key === "harm" ? harm : suicide).samples.length,
                    )
                    .map((key) => (
                      <Line
                        key={key}
                        dataKey={key}
                        stroke={riskConfig[key].color}
                        strokeWidth={2}
                        dot={{ r: 3 }}
                        connectNulls={false}
                        isAnimationActive={false}
                      />
                    ))}
                </ComposedChart>
              </ChartContainer>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
              {[harm, suicide]
                .filter((m) => m.samples.length)
                .map((m) => {
                  const stats = summarize(m.samples)!;
                  return (
                    <Button
                      key={m.key}
                      variant="link"
                      className="h-auto p-0 text-xs text-muted-foreground"
                      onClick={() => setInspect(stats.highs)}
                    >
                      {m.label}峰值 {valueText(m, stats.max)}
                    </Button>
                  );
                })}
              {events.length > 0 && (
                <Button
                  variant="link"
                  size="sm"
                  className="h-auto p-0 text-xs"
                  onClick={() =>
                    setInspect(
                      events.map((record) => ({
                        record,
                        at: record.occurredAt,
                        value: 0,
                      })),
                    )
                  }
                >
                  查看行為紀錄 · {events.length} 筆
                </Button>
              )}
            </div>
          </Panel>
        )}
        <MetricChart
          metric={metrics[3]}
          bucket={bucket}
          onInspect={setInspect}
        />
        <MetricChart
          metric={metrics[4]}
          bucket={bucket}
          onInspect={setInspect}
        />
        {(metrics[0].samples.length > 0 || metrics[4].samples.length > 0) && (
          <Panel
            title="分數分布"
            description="各分數的紀錄筆數 · 心情與食慾 / 10"
          >
            {!metrics[0].samples.length && !metrics[4].samples.length ? (
              <NoData />
            ) : (
              <ChartContainer
                config={{
                  mood: { label: "心情", color: colors.blue },
                  appetite: { label: "食慾", color: colors.teal },
                }}
                className="h-56 w-full"
              >
                <ComposedChart accessibilityLayer data={distribution}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="key" tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} width={32} />
                  <ChartTooltip
                    content={
                      <ChartTooltipContent
                        labelFormatter={(v) => `${v} / 10`}
                        formatter={(v, n) => (
                          <span>
                            {n === "mood" ? "心情" : "食慾"}：{v} 筆
                          </span>
                        )}
                      />
                    }
                  />
                  <ChartLegend content={<ChartLegendContent />} />
                  {metrics[0].samples.length > 0 && (
                    <Bar
                      dataKey="mood"
                      fill={colors.blue}
                      radius={[3, 3, 0, 0]}
                      isAnimationActive={false}
                    />
                  )}
                  {metrics[4].samples.length > 0 && (
                    <Bar
                      dataKey="appetite"
                      fill={colors.teal}
                      radius={[3, 3, 0, 0]}
                      isAnimationActive={false}
                    />
                  )}
                </ComposedChart>
              </ChartContainer>
            )}
          </Panel>
        )}
        {medication.length > 0 && (
          <Panel
            title="用藥紀錄"
            description="✓ 已服用 · − 未服用 · — 未記錄 · * 依睡眠暫歸前一晚"
          >
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>時段</TableHead>
                    {medDays.map((d) => (
                      <TableHead key={d} className="text-center">
                        {d.slice(5).replace("-", "/")}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {Object.entries(medicationPeriods)
                    .filter(([key]) =>
                      medication.some(
                        (e) => e.kind === "medication" && e.data.period === key,
                      ),
                    )
                    .map(([key, label]) => (
                      <TableRow key={key}>
                        <TableHead>{label}</TableHead>
                        {medDays.map((d) => {
                          const records = entries.filter(
                            (e) =>
                              e.kind === "medication" &&
                              e.data.period === key &&
                              medicationDays.get(e.id)?.day === d,
                          );
                          const taken = records.filter(
                            (e) =>
                              e.kind === "medication" &&
                              e.data.status === "taken",
                          ).length;
                          const skipped = records.length - taken;
                          return (
                            <TableCell key={d} className="text-center">
                              {records.length ? (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-auto min-w-8 flex-col px-1 py-2"
                                  aria-label={`${d} ${label}，已服用 ${taken} 筆，未服用 ${skipped} 筆`}
                                  onClick={() =>
                                    setInspect(
                                      records.map((record) => ({
                                        record,
                                        at: record.occurredAt,
                                        value: 0,
                                      })),
                                    )
                                  }
                                >
                                  {records.some(
                                    (e) =>
                                      medicationDays.get(e.id)?.day !==
                                      dayKey(e.occurredAt),
                                  ) && (
                                    <span className="text-muted-foreground">
                                      *
                                    </span>
                                  )}
                                  {taken > 0 && (
                                    <span className="text-emerald-700 dark:text-emerald-400">
                                      ✓{taken > 1 ? taken : ""}
                                    </span>
                                  )}
                                  {skipped > 0 && (
                                    <span className="text-amber-700 dark:text-amber-400">
                                      −{skipped > 1 ? skipped : ""}
                                    </span>
                                  )}
                                </Button>
                              ) : (
                                <span
                                  className="text-muted-foreground"
                                  aria-label="未記錄"
                                >
                                  —
                                </span>
                              )}
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </div>
            <div className="mt-4 flex items-center justify-between gap-2">
              <Button
                variant="link"
                size="sm"
                disabled={medPage === 0}
                onClick={() => setMedPage((p) => p - 1)}
              >
                前一頁
              </Button>
              <span className="text-xs text-muted-foreground">
                {medPage + 1} / {Math.ceil(daily.length / 7)}
              </span>
              <Button
                variant="link"
                size="sm"
                disabled={(medPage + 1) * 7 >= daily.length}
                onClick={() => setMedPage((p) => p + 1)}
              >
                後一頁
              </Button>
            </div>
          </Panel>
        )}
        {(metrics[0].samples.length > 0 || metrics[4].samples.length > 0) && (
          <Panel
            title="心情與食慾波動"
            description="各時段最高減最低 · 單筆紀錄的差值為 0"
          >
            <ChartContainer
              config={{
                mood: { label: "心情落差", color: colors.blue },
                appetite: { label: "食慾落差", color: colors.teal },
              }}
              className="h-56 w-full"
            >
              <ComposedChart
                accessibilityLayer
                data={trimEmptyEdges(
                  moodPoints.map((p, i) => ({
                    key: p.key,
                    mood: p.spread,
                    appetite: appetitePoints[i].spread,
                  })),
                  (p) => p.mood != null || p.appetite != null,
                )}
              >
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="key"
                  minTickGap={32}
                  tickFormatter={(s) =>
                    bucket.hourly ? s.slice(11) : s.slice(5)
                  }
                />
                <YAxis domain={[0, 9]} width={32} />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(v, n) => (
                        <span>
                          {n === "mood" ? "心情落差" : "食慾落差"}：{v} 分
                        </span>
                      )}
                    />
                  }
                />
                <ChartLegend content={<ChartLegendContent />} />
                {metrics[0].samples.length > 0 && (
                  <Bar
                    dataKey="mood"
                    fill={colors.blue}
                    maxBarSize={20}
                    isAnimationActive={false}
                  />
                )}
                {metrics[4].samples.length > 0 && (
                  <Bar
                    dataKey="appetite"
                    fill={colors.teal}
                    maxBarSize={20}
                    isAnimationActive={false}
                  />
                )}
              </ComposedChart>
            </ChartContainer>
          </Panel>
        )}
        <MetricChart
          metric={metrics[5]}
          bucket={bucket}
          onInspect={setInspect}
        />
        {metrics[3].samples.length > 0 && (
          <Panel
            title="入睡與起床時間"
            description="每筆睡眠的實際時間 · 按紀錄日期排列"
          >
            <SleepTimes entries={entries} />
          </Panel>
        )}
        {metrics
          .filter((m) => m.key.startsWith("body:"))
          .map((m) => (
            <MetricChart
              key={m.key}
              metric={m}
              bucket={bucket}
              onInspect={setInspect}
            />
          ))}
      </div>
      <Dialog
        open={!!inspect}
        onOpenChange={(open) => {
          if (!open) setInspect(null);
        }}
      >
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>對應紀錄 · {inspect?.length || 0} 筆</DialogTitle>
          </DialogHeader>
          {inspect?.map((s) => (
            <div key={s.record.id} className="space-y-3 border-t pt-4">
              <p className="text-sm text-muted-foreground">
                {dateLabel(s.at)}
                {behavior(s.record) && ` · ${behavior(s.record)}行為`}
              </p>
              {s.record.kind === "medication" &&
                s.record.data.period === "bedtime" && (
                  <div className="rounded-lg border p-3 text-sm text-muted-foreground">
                    <p>{medicationDays.get(s.record.id)?.reason}</p>
                    {medicationDays.get(s.record.id)?.sleep?.kind ===
                      "sleep" && (
                      <p>
                        對應睡眠：
                        {dateLabel(
                          medicationDays.get(s.record.id)!.sleep!.data.bedtime,
                        )}{" "}
                        →{" "}
                        {dateLabel(
                          medicationDays.get(s.record.id)!.sleep!.data.wakeAt,
                        )}
                      </p>
                    )}
                    <p className="mt-1 text-xs">
                      僅以入睡前 4 小時、至少 3 小時且於 18:00–06:00
                      入睡的唯一睡眠紀錄作顯示對應；凌晨入睡歸前一晚。原始時間不變，非服藥時間的醫療判定。
                    </p>
                  </div>
                )}
              <RecordContent record={s.record} />
            </div>
          ))}
        </DialogContent>
      </Dialog>
    </section>
  );
}
function SleepTimes({ entries }: { entries: Entry[] }) {
  const rows = entries
    .filter((e) => e.kind === "sleep")
    .map((e) => {
      const bed = new Date(e.data.bedtime),
        wake = new Date(e.data.wakeAt);
      return {
        key: e.id,
        label: dateLabel(e.occurredAt),
        bed: bed.getHours() + bed.getMinutes() / 60,
        wake: wake.getHours() + wake.getMinutes() / 60,
        bedLabel: dateLabel(bed),
        wakeLabel: dateLabel(wake),
      };
    });
  if (!rows.length) return <NoData />;
  const time = (n: number) =>
    `${String(Math.floor(n)).padStart(2, "0")}:${String(Math.round((n % 1) * 60)).padStart(2, "0")}`;
  return (
    <ChartContainer
      config={{
        bed: { label: "入睡", color: colors.purple },
        wake: { label: "起床", color: colors.blue },
      }}
      className="h-56 w-full"
    >
      <ComposedChart accessibilityLayer data={rows}>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="key"
          minTickGap={32}
          tickFormatter={(key) =>
            rows.find((row) => row.key === key)?.label.slice(5, 10) || ""
          }
        />
        <YAxis
          domain={[0, 24]}
          ticks={[0, 6, 12, 18, 24]}
          tickFormatter={time}
          width={46}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              labelFormatter={(_, p) => p[0]?.payload.label}
              formatter={(_, name, item) => (
                <span>
                  {name === "bed" ? "入睡" : "起床"}：
                  {name === "bed"
                    ? item.payload.bedLabel
                    : item.payload.wakeLabel}
                </span>
              )}
            />
          }
        />
        <ChartLegend content={<ChartLegendContent />} />
        <Line
          dataKey="bed"
          stroke="none"
          dot={{ r: 4, fill: colors.purple }}
          isAnimationActive={false}
        />
        <Line
          dataKey="wake"
          stroke="none"
          dot={{ r: 4, fill: colors.blue }}
          isAnimationActive={false}
        />
      </ComposedChart>
    </ChartContainer>
  );
}
