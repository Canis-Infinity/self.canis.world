"use client";
import { useState, type FormEvent } from "react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/toast";
import { PasswordInput } from "./password-input";
import { useAuth } from "./auth-context";
import { ApiError, saveName, changePassword } from "@/lib/api";

const fields = [
  ["currentPassword", "目前密碼"],
  ["newPassword", "新密碼"],
  ["confirmPassword", "確認新密碼"],
] as const;
export function AccountSettings() {
  const { user, expire, updateProfile } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [saving, setSaving] = useState<"name" | "password" | null>(null);
  async function submit(
    event: FormEvent<HTMLFormElement>,
    action: "name" | "password",
  ) {
    event.preventDefault();
    if (saving) return;
    setSaving(action);
    try {
      if (action === "name") {
        const result = await saveName(name.trim());
        setName(result.name);
        updateProfile({ name: result.name });
        toast.add({ title: "名稱已更新", type: "success" });
        return;
      }
      const data = new FormData(event.currentTarget);
      const currentPassword = String(data.get("currentPassword") ?? "");
      const newPassword = String(data.get("newPassword") ?? "");
      const confirmPassword = String(data.get("confirmPassword") ?? "");
      if (new TextEncoder().encode(newPassword).length > 72)
        throw new Error("新密碼不可超過 72 bytes");
      if (newPassword !== confirmPassword) throw new Error("兩次密碼不一致");
      if (currentPassword === newPassword)
        throw new Error("新密碼不可與目前密碼相同");
      await changePassword({ currentPassword, newPassword, confirmPassword });
      expire();
      toast.add({ title: "密碼已更新，請使用新密碼重新登入", type: "success" });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) expire();
      toast.add({
        title: error instanceof Error ? error.message : "儲存失敗，請稍後再試",
        type: "error",
      });
    } finally {
      setSaving(null);
    }
  }
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>個人資料</CardTitle>
          <CardDescription>修改側邊欄顯示的名稱。</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-5" onSubmit={(e) => submit(e, "name")}>
            <div className="space-y-2">
              <Label htmlFor="email">登入信箱</Label>
              <Input
                id="email"
                value={user?.email ?? ""}
                readOnly
                className="bg-muted"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="name">名稱</Label>
              <Input
                id="name"
                name="name"
                autoComplete="name"
                maxLength={80}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={!!saving}
              />
            </div>
            <Button
              type="submit"
              disabled={!!saving || !name.trim() || name.trim() === user?.name}
            >
              {saving === "name" ? "儲存中…" : "儲存名稱"}
            </Button>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>變更密碼</CardTitle>
          <CardDescription>
            變更後所有裝置都會登出，請使用新密碼重新登入。
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-5" onSubmit={(e) => submit(e, "password")}>
            <input
              className="sr-only"
              tabIndex={-1}
              aria-hidden
              autoComplete="username"
              readOnly
              value={user?.email ?? ""}
            />
            {fields.map(([key, label]) => (
              <div className="space-y-2" key={key}>
                <Label htmlFor={key}>{label}</Label>
                <PasswordInput
                  id={key}
                  name={key}
                  required
                  disabled={!!saving}
                  autoComplete={
                    key === "currentPassword"
                      ? "current-password"
                      : "new-password"
                  }
                  minLength={key === "currentPassword" ? undefined : 12}
                  aria-describedby={
                    key === "newPassword" ? "password-help" : undefined
                  }
                />
                {key === "newPassword" && (
                  <p
                    id="password-help"
                    className="text-sm text-muted-foreground"
                  >
                    至少 12 個字元，最多 72 bytes，且須與目前密碼不同。
                  </p>
                )}
              </div>
            ))}
            <Button type="submit" disabled={!!saving}>
              {saving === "password" ? "更新中…" : "更新密碼"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
