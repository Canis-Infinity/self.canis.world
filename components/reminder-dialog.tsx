"use client";
import { useEffect, useState } from "react";
import { EntryEditor } from "./entry-editor";
import { ChevronRight } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { getEntries } from "@/lib/api";
import {
  currentMedication,
  pendingReminders,
  reminderInfo,
  dailyKeys,
  type Reminder,
} from "@/lib/reminders";

export function ReminderDialog({
  enabled,
  onSaved,
}: {
  enabled: Reminder[];
  onSaved: () => void;
}) {
  // Only check once per sign-in or page load, never while editing switches.
  const [initial] = useState(enabled);
  const [items, setItems] = useState<Reminder[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    const now = new Date();
    const { period, from, to } = currentMedication(now);
    async function check() {
      try {
        const entries = initial.includes(period)
          ? await getEntries(
              controller.signal,
              new URLSearchParams({
                kind: "medication",
                from: from.toISOString(),
                to: to.toISOString(),
              }).toString(),
            )
          : [];
        if (!controller.signal.aborted)
          setItems(pendingReminders(initial, now, entries));
      } catch {
        if (controller.signal.aborted) return;
        setItems(dailyKeys.filter((key) => initial.includes(key)));
        toast.add({ title: "無法確認用藥紀錄，請自行核對", type: "error" });
      }
    }
    void check();
    return () => controller.abort();
  }, [initial]);
  const [editing, setEditing] = useState<Reminder | null>(null);
  if (editing) {
    const { kind, period } = reminderInfo(editing);
    return (
      <EntryEditor
        kind={kind}
        initialPeriod={period}
        onClose={() => setEditing(null)}
        onSaved={async () => {
          setItems((current) => current.filter((key) => key !== editing));
          onSaved();
        }}
      />
    );
  }
  const dismiss = () => setItems([]);
  return (
    <Dialog
      open={items.length > 0}
      onOpenChange={(open) => {
        if (!open) dismiss();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>日常提醒</DialogTitle>
          <DialogDescription>
            點選項目即可新增紀錄。儲存後會顯示其餘提醒。
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          {items.map((key) => {
            const { label, icon: Icon, time } = reminderInfo(key);
            return (
              <Button
                variant="outline"
                key={key}
                onClick={() => setEditing(key)}
                className="h-auto justify-start gap-3 p-3"
              >
                <Icon className="size-5 text-primary" />
                {time ? "請確認" + label + "狀況" : label}
                <ChevronRight className="ml-auto size-4 text-muted-foreground" />
              </Button>
            );
          })}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={dismiss}>
            稍後再說
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
