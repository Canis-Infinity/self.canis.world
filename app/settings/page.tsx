import { ReminderSettings } from "@/components/reminder-settings";
import { AccountSettings } from "@/components/account-settings";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Bell, UserRound } from "lucide-react";
export const metadata = { title: "設定" };
export default function Page() {
  return (
    <main id="main" className="space-y-6 p-4 sm:p-6">
      <h1 className="text-2xl font-semibold">設定</h1>
      <Tabs defaultValue="reminders" className="min-w-0 gap-6">
        <div className="overflow-x-auto border-b pb-1">
          <TabsList
            variant="line"
            aria-label="設定分類"
            className="min-w-max justify-start"
          >
            <TabsTrigger value="reminders" className="px-3">
              <Bell aria-hidden />
              提醒設定
            </TabsTrigger>
            <TabsTrigger value="account" className="px-3">
              <UserRound aria-hidden />
              帳號設定
            </TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="reminders">
          <ReminderSettings />
        </TabsContent>
        <TabsContent value="account" keepMounted>
          <AccountSettings />
        </TabsContent>
      </Tabs>
    </main>
  );
}
