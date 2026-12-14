"use client";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import Link from "next/link";
import { flushSync } from "react-dom";
import { RecordPagination } from "./record-pagination";
import { useAuth } from "./auth-context";
import { ContentSkeleton } from "./content-skeleton";
import { AppointmentCalendar } from "./appointment-calendar";
import {
  CalendarDays,
  Heart,
  Moon,
  Utensils,
  FileText,
  Plus,
  RefreshCw,
  Search,
  Pencil,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
  EmptyMedia,
  EmptyContent,
} from "@/components/ui/empty";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { toast } from "@/components/ui/toast";
import { api, ApiError, getEntries } from "@/lib/api";
import {
  categories,
  moodScore,
  scoreColor,
  kinds,
  dayKey,
  dateLabel,
  summary,
  formatSleepDuration,
  type Kind,
  type Entry,
} from "@/lib/records";
import { ReportExport } from "./report-export";
import { ReportSection } from "./report-section";
import { MoodTrend, type TrendPeriod } from "./mood-trend";
import { ImageGallery } from "./image-gallery";
import { RecordContent } from "./record-content";
import { EntryEditor } from "./entry-editor";
import { DateRangeField } from "./date-range-field";
type View = "dashboard" | "report" | Kind;
function defaultRange(reportDate?: string) {
  const to = reportDate ? new Date(`${reportDate}T12:00:00`) : new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - 29);
  from.setHours(0, 0, 0, 0);
  return { from, to };
}
export function SelfApp({
  view = "dashboard",
  reportDate,
}: {
  view?: View;
  reportDate?: string;
}) {
  const { user, refreshTick, expire } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [records, setRecords] = useState<Entry[]>([]);
  const [editor, setEditor] = useState<{
    kind: Kind;
    record?: Entry;
    date?: Date;
  } | null>(null);
  const [deleting, setDeleting] = useState<Entry | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [initialRange] = useState(() => defaultRange(reportDate));
  const [from, setFrom] = useState(initialRange.from);
  const [to, setTo] = useState(initialRange.to);
  const [draftFrom, setDraftFrom] = useState(initialRange.from);
  const [draftTo, setDraftTo] = useState(initialRange.to);
  const [draftSortOrder, setDraftSortOrder] = useState<"desc" | "asc">("desc");
  const [trendPeriod, setTrendPeriod] = useState<TrendPeriod>("day");
  const [revision, setRevision] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [reportFilterRevision, setReportFilterRevision] = useState(0);
  const [reportKind, setReportKind] = useState<Kind>("mood");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");
  const [includeImages, setIncludeImages] = useState(false);
  const [month, setMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const [search, setSearch] = useState("");
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [stats, setStats] = useState<{
    days: number;
    moodCount: number;
    moodAverage: number | null;
    sleepCount: number;
    sleepAverage: number | null;
    appetiteCount: number;
    appetiteAverage: number | null;
    nextVisit: Entry | null;
  } | null>(null);
  const [exportRecords, setExportRecords] = useState<Entry[] | null>(null);
  const requestId = useRef(0);
  const activeRequest = useRef<AbortController | null>(null);
  const draftEnd = new Date(draftTo);
  draftEnd.setHours(23, 59, 59, 999);
  const validDraftRange = draftFrom <= draftEnd;
  function applyFilters() {
    if (!validDraftRange) return;
    setFrom(draftFrom);
    setTo(draftTo);
    setSearch(query.trim());
    setSortOrder(draftSortOrder);
    setPage(1);
    setReportFilterRevision((value) => value + 1);
  }
  function resetFilters() {
    const range = defaultRange(reportDate);
    setDraftFrom(range.from);
    setDraftTo(range.to);
    setFrom(range.from);
    setTo(range.to);
    setQuery("");
    setSearch("");
    setDraftSortOrder("desc");
    setSortOrder("desc");
    setPage(1);
    setReportFilterRevision((value) => value + 1);
  }
  const params = useMemo(() => {
    const start =
      view === "appointment"
        ? new Date(month.getFullYear(), month.getMonth(), 1 - month.getDay())
        : from;
    const end =
      view === "appointment"
        ? new Date(month.getFullYear(), month.getMonth() + 1, 0)
        : new Date(to);
    if (view === "appointment") end.setDate(end.getDate() + 6 - end.getDay());
    end.setHours(23, 59, 59, 999);
    return new URLSearchParams({
      from: start.toISOString(),
      to: end.toISOString(),
      kind: view === "dashboard" || view === "report" ? "journal" : view,
      q: view === "appointment" ? "" : search,
      ...(view === "report" ? { sort: sortOrder } : {}),
    }).toString();
  }, [view, from, to, search, month, sortOrder]);
  const load = useCallback(
    async (background = false) => {
      activeRequest.current?.abort();
      const controller = new AbortController();
      activeRequest.current = controller;
      const id = ++requestId.current;
      if (!background) setLoading(true);
      setError("");
      try {
        if (view === "appointment") {
          const entries = await getEntries(controller.signal, params);
          if (id === requestId.current) setRecords(entries);
        } else {
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          const extras = new URLSearchParams({
            page: String(page),
            limit: String(view === "report" ? 1 : pageSize),
            ...(view === "dashboard" || view === "report"
              ? {
                  stats: "1",
                  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                  today: today.toISOString(),
                }
              : {}),
          });
          const result = await api<{
            entries: Entry[];
            total: number;
            page: number;
            pages: number;
            stats?: typeof stats;
          }>(`/entries?${params}&${extras}`, { signal: controller.signal });
          if (id !== requestId.current) return;
          setRecords(result.entries);
          setTotal(result.total);
          setPages(result.pages);
          setPage(result.page);
          setStats(result.stats || null);
        }
      } catch (e) {
        if (controller.signal.aborted || id !== requestId.current) return;
        if (e instanceof ApiError && e.status === 401) {
          expire();
          setRecords([]);
        } else setError(e instanceof Error ? e.message : "無法讀取紀錄");
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [expire, view, params, page, pageSize],
  );
  useEffect(() => {
    void load();
    return () => {
      activeRequest.current?.abort();
    };
  }, [load, refreshTick]);
  const end = new Date(to);
  end.setHours(23, 59, 59, 999);
  const validRange = from <= end;
  const filtered = exportRecords || records;
  const appointments = records;
  const nextVisit = stats?.nextVisit;
  const moodAverage =
    stats?.moodAverage == null ? "—" : stats.moodAverage.toFixed(1);
  const sleepAverage =
    stats?.sleepAverage == null ? "—" : formatSleepDuration(stats.sleepAverage);
  const appetiteAverage =
    stats?.appetiteAverage == null ? "—" : stats.appetiteAverage.toFixed(1);
  async function prepareExport() {
    const entries = await getEntries(undefined, params);
    flushSync(() => setExportRecords(entries));
    return entries;
  }
  const title =
    view === "dashboard"
      ? "我的狀態總覽"
      : view === "report"
        ? "回診摘要"
        : categories[view].label;

  async function remove() {
    if (!deleting) return;
    setDeleteBusy(true);
    const target = deleting;
    async function deleteRecord() {
      await api(`/entries/${target.id}`, {
        method: "DELETE",
        body: JSON.stringify({ version: target.version }),
      });
      setDeleting(null);
      await load(true);
      setRevision((value) => value + 1);
    }
    try {
      await toast
        .promise(deleteRecord(), {
          loading: { title: "刪除紀錄中…" },
          success: { title: "紀錄已刪除" },
          error: (error: unknown) => ({
            title: "無法刪除",
            description: error instanceof Error ? error.message : "請稍後重試",
          }),
        })
        .catch(() => undefined);
    } finally {
      setDeleteBusy(false);
    }
  }
  function empty(
    label = "這段時間還沒有紀錄",
    description = "從一筆簡單的記錄開始，讓回診時的回顧更容易。",
    kind: Kind = view === "dashboard" || view === "report" ? "mood" : view,
  ) {
    return (
      <Empty className="border border-dashed">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <NotebookIcon />
          </EmptyMedia>
          <EmptyTitle>{label}</EmptyTitle>
          <EmptyDescription>{description}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button onClick={() => setEditor({ kind })}>
            <Plus />
            新增記錄
          </Button>
        </EmptyContent>
      </Empty>
    );
  }
  function recordCard(r: Entry, print = false) {
    const Icon = categories[r.kind].icon;
    const text = [r.note, ...Object.values(r.data)].join("\n");
    const longContent = text.length > 1000 || text.split("\n").length > 18;
    const rating =
      r.kind === "mood"
        ? moodScore(r.data)
        : r.kind === "diet"
          ? r.data.appetite
          : null;
    return (
      <Card
        key={r.id}
        data-record-kind={r.kind}
        className={`record-card ${longContent ? "record-card-long" : ""} ${rating !== null ? "border-l-4" : ""}`}
        style={
          rating !== null
            ? ({
                borderLeftColor: scoreColor(rating),
                "--record-score-color": scoreColor(rating),
              } as CSSProperties)
            : undefined
        }
      >
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <Icon className="size-4" />
                <span>{categories[r.kind].label}</span>
                <span>·</span>
                <time dateTime={r.occurredAt}>
                  {dateLabel(r.occurredAt, r.kind === "appointment")}
                </time>
              </div>
              {r.kind === "appointment" && <CardTitle>{r.title}</CardTitle>}
            </div>
            {!print && (
              <div className="flex gap-1 print:hidden">
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`編輯 ${r.title}`}
                  onClick={() => setEditor({ kind: r.kind, record: r })}
                >
                  <Pencil />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`刪除 ${r.title}`}
                  onClick={() => setDeleting(r)}
                >
                  <Trash2 />
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <RecordContent record={r} />
          {r.kind === "appointment" && !print && (
            <Button
              variant="outline"
              render={<Link href={`/report?date=${dayKey(r.occurredAt)}`} />}
            >
              <FileText />
              準備回診前 30 天摘要
            </Button>
          )}
          {r.images.length > 0 && (!print || includeImages) && (
            <ImageGallery
              images={r.images}
              title={r.title}
              print={!!exportRecords}
            />
          )}
        </CardContent>
      </Card>
    );
  }
  return (
    <>
      <div
        id="main"
        className={`mx-auto w-full ${view === "appointment" ? "max-w-none" : "max-w-6xl"} space-y-7 px-4 py-6 sm:px-6 print:max-w-none print:p-0`}
      >
        {view !== "appointment" && (
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="mb-2 text-sm text-muted-foreground">
                {view === "dashboard"
                  ? "留一點時間，給自己。"
                  : view === "report"
                    ? "把日常變化整理好，帶去下次回診。"
                    : categories[view].description}
              </p>
              <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
            </div>
            <div className="print:hidden">
              {view === "report" ? (
                <ReportExport
                  records={records}
                  total={total}
                  prepare={prepareExport}
                  onFinish={() => setExportRecords(null)}
                  email={user?.email || ""}
                  from={from}
                  to={to}
                  query={search}
                  sortOrder={sortOrder}
                  includeImages={includeImages}
                  onImagesChange={setIncludeImages}
                  disabled={
                    loading || !!error || !filtered.length || !validRange
                  }
                />
              ) : view === "dashboard" ? (
                <DropdownMenu>
                  <DropdownMenuTrigger render={<Button />}>
                    <Plus />
                    新增記錄
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {kinds.map((k) => {
                      const Icon = categories[k].icon;
                      return (
                        <DropdownMenuItem
                          key={k}
                          onClick={() => setEditor({ kind: k })}
                        >
                          <Icon />
                          {categories[k].label}
                        </DropdownMenuItem>
                      );
                    })}
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <Button onClick={() => setEditor({ kind: view })}>
                  <Plus />
                  新增記錄
                </Button>
              )}
            </div>
          </div>
        )}
        {view !== "appointment" && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              applyFilters();
            }}
            className={`grid min-w-0 items-end gap-4 rounded-xl border bg-background p-4 ${view === "report" ? "md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)_auto]" : "md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]"} print:hidden`}
          >
            <DateRangeField
              from={draftFrom}
              to={draftTo}
              onChange={(start, end) => {
                setDraftFrom(start);
                setDraftTo(end);
              }}
            />
            <div className="relative min-w-0">
              <Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" />
              <Input
                aria-label="搜尋紀錄"
                placeholder="搜尋標題或紀錄內容"
                maxLength={200}
                className="pl-9"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                }}
              />
            </div>
            {view === "report" && (
              <Select
                value={draftSortOrder}
                onValueChange={(value) => {
                  if (value !== "asc" && value !== "desc") return;
                  setDraftSortOrder(value);
                }}
              >
                <SelectTrigger aria-label="紀錄時間排序" className="w-full">
                  <SelectValue>
                    {draftSortOrder === "desc"
                      ? "時間由新到舊"
                      : "時間由舊到新"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="desc">時間由新到舊</SelectItem>
                  <SelectItem value="asc">時間由舊到新</SelectItem>
                </SelectContent>
              </Select>
            )}
            <div className="flex justify-end gap-2 md:col-span-full">
              <Button type="button" variant="outline" onClick={resetFilters}>
                重設
              </Button>
              <Button type="submit" disabled={!validDraftRange}>
                套用
              </Button>
            </div>
          </form>
        )}
        {!validDraftRange && view !== "appointment" && (
          <p role="alert" className="text-destructive">
            開始日期不可晚於結束日期。
          </p>
        )}
        {error ? (
          <Card>
            <CardHeader>
              <CardTitle>暫時無法取得紀錄</CardTitle>
              <CardDescription>{error}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button onClick={() => void load()}>
                <RefreshCw />
                重新載入
              </Button>
            </CardContent>
          </Card>
        ) : loading ? (
          <ContentSkeleton view={view} />
        ) : (
          <>
            {(view === "dashboard" || view === "report") && (
              <>
                <div className="report-meta hidden print:block">
                  <p>
                    {user?.name} · {dayKey(from)} 至 {dayKey(to)} ·{" "}
                    {filtered.length} 筆{search && ` · 搜尋：${search}`}
                  </p>
                </div>
                <div className="report-stats grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {[
                    {
                      label: "已記錄天數",
                      value: stats?.days || 0,
                      unit: "天 · 依目前日期範圍",
                      icon: CalendarDays,
                    },
                    {
                      label: "平均心情",
                      value: moodAverage === "—" ? "—" : `${moodAverage} / 10`,
                      unit: `${stats?.moodCount || 0} 筆紀錄`,
                      icon: Heart,
                    },
                    {
                      label: "平均睡眠",
                      value: sleepAverage,
                      unit: `${stats?.sleepCount || 0} 筆紀錄`,
                      icon: Moon,
                    },
                    {
                      label: "平均食慾",
                      value:
                        appetiteAverage === "—"
                          ? "—"
                          : `${appetiteAverage} / 10`,
                      unit: `${stats?.appetiteCount || 0} 筆紀錄`,
                      icon: Utensils,
                    },
                  ].map(({ label, value, unit, icon: Icon }) => (
                    <Card key={label}>
                      <CardHeader>
                        <CardDescription className="flex items-center gap-2">
                          <Icon
                            className="size-4 shrink-0"
                            aria-hidden="true"
                          />
                          {label}
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <p
                          className={`${label === "平均睡眠" ? "text-xl" : "text-3xl"} font-semibold tabular-nums`}
                        >
                          {value}
                        </p>
                        <p className="mt-2 text-sm text-muted-foreground">
                          {unit}
                        </p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </>
            )}
            {view === "dashboard" && (
              <>
                <div className="space-y-5">
                  <MoodTrend
                    rangeFrom={from}
                    rangeTo={to}
                    search={search}
                    period={trendPeriod}
                    onPeriodChange={setTrendPeriod}
                    revision={revision + refreshTick}
                  />
                  <Card>
                    <CardHeader>
                      <CardTitle>下次回診</CardTitle>
                      <CardDescription>記得帶上這段時間的觀察</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {nextVisit ? (
                        <>
                          <p className="text-xl font-semibold">
                            {dateLabel(nextVisit.occurredAt, true)}
                          </p>
                          <p>{summary(nextVisit)}</p>
                          <p className="line-clamp-3 text-muted-foreground">
                            {nextVisit.kind === "appointment" &&
                              nextVisit.data.questions}
                          </p>
                          <Button
                            variant="outline"
                            render={<Link href="/report" />}
                          >
                            <FileText />
                            整理回診摘要
                          </Button>
                        </>
                      ) : (
                        <>
                          <p className="text-muted-foreground">
                            尚未安排下一次回診
                          </p>
                          <Button
                            variant="outline"
                            onClick={() => setEditor({ kind: "appointment" })}
                          >
                            <CalendarDays />
                            新增記錄
                          </Button>
                        </>
                      )}
                    </CardContent>
                  </Card>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-xl font-semibold">最近的紀錄</h2>
                  <Badge variant="secondary">共 {total} 筆</Badge>
                </div>
                <div className="space-y-4">
                  {filtered.length
                    ? filtered.map((r) => recordCard(r))
                    : empty()}
                </div>
              </>
            )}
            {view === "appointment" && (
              <AppointmentCalendar
                month={month}
                setMonth={setMonth}
                appointments={appointments}
                onCreate={(date) => setEditor({ kind: "appointment", date })}
                onEdit={(record) => setEditor({ kind: "appointment", record })}
              />
            )}
            {view === "report" && (
              <>
                <p className="text-sm text-muted-foreground print:hidden">
                  {dayKey(from)} 至 {dayKey(to)} · {total}{" "}
                  筆紀錄。這份摘要僅整理你填寫的內容，方便回診討論。
                </p>

                {total ? (
                  <Tabs
                    value={reportKind}
                    onValueChange={(value) => {
                      if (kinds.includes(value as Kind))
                        setReportKind(value as Kind);
                    }}
                    className="min-w-0 gap-6 print:block"
                  >
                    <div
                      className={`${exportRecords ? "hidden" : ""} min-w-0 overflow-x-auto border-b pb-1 print:hidden`}
                    >
                      <TabsList
                        variant="line"
                        aria-label="回診摘要分類"
                        className="min-w-max justify-start"
                      >
                        {kinds
                          .filter((kind) => kind !== "appointment")
                          .map((kind) => {
                            const Icon = categories[kind].icon;
                            return (
                              <TabsTrigger
                                key={kind}
                                value={kind}
                                className="px-3"
                              >
                                <Icon aria-hidden="true" />
                                {categories[kind].label}
                              </TabsTrigger>
                            );
                          })}
                      </TabsList>
                    </div>
                    {kinds
                      .filter((kind) => kind !== "appointment")
                      .map((kind) => (
                        <TabsContent
                          key={kind}
                          value={kind}
                          keepMounted
                          hidden={!exportRecords && reportKind !== kind}
                          inert={!exportRecords && reportKind !== kind}
                          className="print:mb-5 print:block"
                        >
                          <ReportSection
                            key={`${kind}:${params}:${reportFilterRevision}:${revision}`}
                            kind={kind}
                            params={params}
                            exportRecords={exportRecords}
                            renderRecord={(record) => recordCard(record, true)}
                            emptyState={empty(
                              "這段時間還沒有紀錄",
                              "從一筆簡單的記錄開始，讓回診時的回顧更容易。",
                              kind,
                            )}
                          />
                        </TabsContent>
                      ))}
                  </Tabs>
                ) : (
                  empty()
                )}
              </>
            )}
            {view !== "dashboard" &&
              view !== "report" &&
              view !== "appointment" && (
                <>
                  <p className="text-sm text-muted-foreground">
                    共 {total} 筆紀錄
                  </p>
                  <div className="space-y-4">
                    {filtered.length
                      ? filtered.map((r) => recordCard(r))
                      : empty()}
                  </div>
                </>
              )}
            {view !== "appointment" && view !== "report" && !exportRecords && (
              <RecordPagination
                page={page}
                pages={pages}
                total={total}
                pageSize={pageSize}
                onChange={setPage}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setPage(1);
                }}
              />
            )}
          </>
        )}
      </div>
      {editor && (
        <EntryEditor
          kind={editor.kind}
          record={editor.record}
          initialDate={editor.date}
          onClose={() => setEditor(null)}
          onSaved={async () => {
            await load(true);
            setRevision((value) => value + 1);
          }}
          onDelete={
            editor.record
              ? () => {
                  setDeleting(editor.record!);
                  setEditor(null);
                }
              : undefined
          }
        />
      )}
      <AlertDialog
        open={!!deleting}
        onOpenChange={(open) => !open && !deleteBusy && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>刪除這筆紀錄？</AlertDialogTitle>
            <AlertDialogDescription>
              「{deleting?.title}」刪除後無法復原。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteBusy}>取消</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={deleteBusy}
              onClick={remove}
            >
              {deleteBusy ? "刪除中…" : "確認刪除"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
function NotebookIcon() {
  return <FileText />;
}
