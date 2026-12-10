"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { endOfDay, startOfDay, addDays } from "date-fns";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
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
  visibleMetricPoints,
  summarize,
  trimEmptyEdges,
  medicationSleepDay,
  type Metric,
  type Sample,
  type TrendPeriod,
} from "@/lib/trend-data";
import { RecordContent } from "./record-content";
import { PageNavigation } from "./record-pagination";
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
    : `${scoreText(n)} ${m.unit.startsWith("/") ? "分" : m.unit}`;
}
function Panel({
  title,
  description,
  children,
  className = "",
}: {
  className?: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Card className={`min-w-0 gap-4 ${className}`}>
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
function MetricTooltipRows({
  metric,
  point,
}: {
  metric: Metric;
  point: ReturnType<typeof metricPoints>[number];
}) {
  return (
    <dl
      className="grid min-w-36 grid-cols-[auto_1fr] gap-x-5 gap-y-1.5"
      data-testid="metric-tooltip-values"
    >
      {(
        [
          ["平均", point.average],
          ["最低", point.minimum],
          ["最高", point.maximum],
        ] as const
      ).map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="text-right font-medium tabular-nums">
            {value == null ? "未記錄" : valueText(metric, value)}
          </dd>
        </div>
      ))}
      <dt className="text-muted-foreground">紀錄</dt>
      <dd className="text-right">{point.count} 筆</dd>
    </dl>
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
  const data = visibleMetricPoints(metric, bucket);
  const stats = summarize(metric.samples);
  if (!stats) return null;
  const color = metric.key === "appetite" ? colors.teal : colors.blue;
  const hasRange =
    ["mood", "appetite", "quality"].includes(metric.key) &&
    data.some(
      (point) =>
        point.minimum != null &&
        point.maximum != null &&
        point.minimum < point.maximum,
    );
  const config = {
    range: { label: "最低–最高範圍", color },
    average: { label: "平均", color },
  };
  return (
    <Panel
      title={`${metric.label}${metric.key === "sleep" ? "" : "趨勢"}`}
      description={
        metric.key === "quality"
          ? "5 分制 · 僅顯示有紀錄的時段，未記錄不代表沒睡覺"
          : `${metric.max === 10 ? "10 分制" : metric.unit} · ${hasRange ? "平均與最低–最高範圍" : "各時段平均"}`
      }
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
                    formatter={(_value, _name, item) => (
                      <MetricTooltipRows metric={metric} point={item.payload} />
                    )}
                  />
                }
              />
              <ChartLegend content={<ChartLegendContent />} />
              {hasRange && (
                <Area
                  dataKey="range"
                  type="linear"
                  stroke="none"
                  fill={color}
                  fillOpacity={0.16}
                  dot={false}
                  activeDot={false}
                  tooltipType="none"
                  connectNulls={false}
                  isAnimationActive={false}
                />
              )}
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
      harmStats: p,
      suicideStats: suicidePoints[i],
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
        空白代表未記錄；移到圖上可查看平均、最低與最高。點選圖下數值可開啟原始紀錄。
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
          <Panel title="自傷與自殺傾向" description="10 分制 · 各時段最高值">
            {!harm.samples.length && !suicide.samples.length ? null : (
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
                        formatter={(_value, name, item) => (
                          <div className="space-y-1">
                            <p className="font-medium">
                              {name === "harm" ? "自傷傾向" : "自殺傾向"}
                            </p>
                            <MetricTooltipRows
                              metric={name === "harm" ? harm : suicide}
                              point={
                                name === "harm"
                                  ? item.payload.harmStats
                                  : item.payload.suicideStats
                              }
                            />
                          </div>
                        )}
                      />
                    }
                  />
                  <ChartLegend content={<ChartLegendContent />} />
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
        {medication.length > 0 && (
          <Panel
            title="用藥紀錄"
            description="睡前紀錄於凌晨 6 點前歸前一天；每筆保留實際時間，點選可核對睡眠。"
            className="lg:col-span-2"
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>時段</TableHead>
                  {medDays.map((day) => (
                    <TableHead key={day} className="text-center">
                      {day.slice(5).replace("-", "/")}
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
                      {medDays.map((day) => (
                        <TableCell key={day} className="align-top text-center">
                          <div className="flex flex-col items-center gap-1">
                            {medication
                              .filter(
                                (e) =>
                                  e.kind === "medication" &&
                                  e.data.period === key &&
                                  medicationDays.get(e.id)?.day === day,
                              )
                              .map((record) => {
                                const nextDay =
                                  dayKey(record.occurredAt) !== day;
                                return (
                                  <Button
                                    key={record.id}
                                    variant="ghost"
                                    className="h-auto min-w-20 flex-col gap-0.5 px-2 py-2 text-xs font-normal"
                                    aria-label={`${day} ${label} ${dateLabel(record.occurredAt)}`}
                                    title={dateLabel(record.occurredAt)}
                                    onClick={() =>
                                      setInspect([
                                        {
                                          record,
                                          at: record.occurredAt,
                                          value: 0,
                                        },
                                      ])
                                    }
                                  >
                                    <span
                                      className={
                                        record.kind === "medication" &&
                                        record.data.status === "taken"
                                          ? "text-emerald-700 dark:text-emerald-400"
                                          : "text-amber-700 dark:text-amber-400"
                                      }
                                    >
                                      {record.kind === "medication" &&
                                      record.data.status === "taken"
                                        ? "已服用"
                                        : "未服用"}
                                    </span>
                                    <span className="text-muted-foreground">
                                      {nextDay ? "翌日 " : ""}
                                      {new Date(
                                        record.occurredAt,
                                      ).toLocaleTimeString("zh-TW", {
                                        hour: "2-digit",
                                        minute: "2-digit",
                                        hour12: false,
                                      })}
                                    </span>
                                  </Button>
                                );
                              })}
                            {!medication.some(
                              (e) =>
                                e.kind === "medication" &&
                                e.data.period === key &&
                                medicationDays.get(e.id)?.day === day,
                            ) && (
                              <span className="py-2 text-xs text-muted-foreground">
                                未記錄
                              </span>
                            )}
                          </div>
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
            <div className="mt-4 flex justify-end">
              <PageNavigation
                page={medPage + 1}
                pages={Math.ceil(daily.length / 7)}
                onChange={(page) => setMedPage(page - 1)}
                label="用藥紀錄分頁"
              />
            </div>
          </Panel>
        )}
        <MetricChart
          metric={metrics[5]}
          bucket={bucket}
          onInspect={setInspect}
        />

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
                      睡前紀錄以早上 6
                      點換日。睡眠僅供時間核對，不更動原始紀錄。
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
