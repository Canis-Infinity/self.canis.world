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
  updateProfile: (changes: Partial<Pick<User, "name" | "reminders">>) => void;
  refreshTick: number;
  expire: () => void;
}>({ user: null, updateProfile: () => {}, refreshTick: 0, expire: () => {} });
export function useAuth() {
  return useContext(AuthContext);
}
