"use client";

import { useEffect, useState, type ReactNode } from "react";
import { api, ApiError } from "@/lib/api";
import { categories, type Entry, type Kind } from "@/lib/records";
import { useAuth } from "./auth-context";
import { Button } from "@/components/ui/button";
import { RecordPagination } from "./record-pagination";

export function ReportSection({
  kind,
  params,
  exportRecords,
  renderRecord,
  emptyState,
}: {
  kind: Kind;
  params: string;
  exportRecords: Entry[] | null;
  renderRecord: (record: Entry) => ReactNode;
  emptyState: ReactNode;
}) {
  const { expire } = useAuth();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [retry, setRetry] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    entries: Entry[];
    total: number;
    page: number;
    pages: number;
  }>({ entries: [], total: 0, page: 1, pages: 0 });

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams(params);
    query.set("kind", kind);
    query.set("page", String(page));
    query.set("limit", String(pageSize));
    setLoading(true);
    setError("");
    api<typeof result>(`/entries?${query}`, { signal: controller.signal })
      .then((next) => {
        if (!controller.signal.aborted) setResult(next);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiError && error.status === 401) expire();
        setError(error instanceof Error ? error.message : "無法讀取紀錄");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [params, kind, page, pageSize, retry, expire]);

  const records = exportRecords
    ? exportRecords.filter((record) => record.kind === kind)
    : result.entries;
  const total = exportRecords ? records.length : result.total;
  const Icon = categories[kind].icon;
  const exporting = exportRecords !== null;
  return (
    <section
      data-record-kind={kind}
      aria-busy={!exporting && loading}
      className={`report-section space-y-4 ${!records.length ? "print:hidden" : ""}`}
    >
      <h2
        className={`${exporting ? "flex" : "hidden print:flex"} items-center gap-2 text-xl font-semibold`}
      >
        <Icon className="size-4" aria-hidden="true" />
        {categories[kind].label}
        {(exporting || (!loading && !error)) && (
          <span className="text-sm font-normal text-muted-foreground">
            共 {total} 筆
          </span>
        )}
      </h2>
      {!exporting && !loading && !error && (
        <p className="text-sm text-muted-foreground print:hidden">
          共 {total} 筆
        </p>
      )}
      {!exporting && loading ? (
        <p role="status" className="text-sm text-muted-foreground">
          載入中…
        </p>
      ) : !exporting && error ? (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
          <Button
            variant="outline"
            onClick={() => setRetry((value) => value + 1)}
          >
            重新載入
          </Button>
        </div>
      ) : (
        <>
          {records.length ? (
            records.map(renderRecord)
          ) : (
            !exporting && emptyState
          )}
          {!exporting && (
            <RecordPagination
              label={`${categories[kind].label}分頁`}
              page={result.page}
              pages={result.pages}
              total={result.total}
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
    </section>
  );
}
