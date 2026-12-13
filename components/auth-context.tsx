"use client";
import { createContext, useContext } from "react";
import type { Reminder } from "@/lib/reminders";
export type User = {
  reminders?: Reminder[];
  name: string;
  email: string;
  role?: "admin" | "user";
};
export const AuthContext = createContext<{
  user: User | null;
  updateReminders: (keys: Reminder[]) => void;
  refreshTick: number;
  expire: () => void;
}>({ user: null, updateReminders: () => {}, refreshTick: 0, expire: () => {} });
export function useAuth() {
  return useContext(AuthContext);
}
