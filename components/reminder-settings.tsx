"use client";
import { useState } from "react";
import { Switch } from "@base-ui/react/switch";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { useAuth } from "./auth-context";
import { saveReminder } from "@/lib/api";
import {
  dailyKeys,
  periods,
  reminderInfo,
  type Reminder,
} from "@/lib/reminders";

const groups = [
  {
    title: "用藥提醒",
    description: "只提醒目前時段。已記錄服用或未服用就不再提醒。",
    keys: periods,
  },
  {
    title: "日常紀錄提醒",
    description: "每次開啟網站都會提醒，即使今天已經記錄過。",
    keys: dailyKeys,
  },
];
export function ReminderSettings() {
  const { user, updateProfile } = useAuth();
  const [saving, setSaving] = useState<Reminder | null>(null);
  async function toggle(key: Reminder, enabled: boolean) {
    if (saving) return;
    setSaving(key);
    try {
      const result = await toast
        .promise(saveReminder(key, enabled), {
          loading: { title: "儲存提醒設定中…" },
          success: { title: "提醒設定已儲存" },
          error: { title: "提醒設定儲存失敗，請再試一次" },
        })
        .catch(() => null);
      if (result) updateProfile({ reminders: result.reminders });
    } finally {
      setSaving(null);
    }
  }
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">
          開啟網站時，以一個對話框顯示提醒。設定會自動儲存到你的帳號，時段依裝置時間判斷。
        </p>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        {groups.map((group) => (
          <Card key={group.title}>
            <CardHeader>
              <CardTitle>{group.title}</CardTitle>
              <CardDescription>{group.description}</CardDescription>
            </CardHeader>
            <CardContent className="divide-y">
              {group.keys.map((key) => {
                const { icon: Icon, label, time } = reminderInfo(key);
                return (
                  <label
                    key={key}
                    className="flex min-h-16 cursor-pointer items-center gap-3 py-3 text-sm"
                  >
                    <Icon
                      aria-hidden
                      className="size-5 text-muted-foreground"
                    />
                    <span className="flex-1 font-medium">
                      {label}
                      {time && (
                        <span className="block text-xs font-normal text-muted-foreground">
                          {time}
                        </span>
                      )}
                    </span>
                    <Switch.Root
                      aria-label={label}
                      checked={user?.reminders?.includes(key) ?? false}
                      disabled={!!saving}
                      onCheckedChange={(checked) => toggle(key, checked)}
                      className="inline-flex h-6 w-11 shrink-0 items-center rounded-full bg-input p-0.5 outline-offset-4 transition-colors data-checked:bg-primary data-disabled:opacity-60"
                    >
                      <Switch.Thumb className="size-5 rounded-full bg-white shadow-sm transition-transform data-checked:translate-x-5" />
                    </Switch.Root>
                  </label>
                );
              })}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
