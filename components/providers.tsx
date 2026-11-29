"use client";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { ThemeProvider } from "next-themes";
import NextTopLoader from "nextjs-toploader";
import { Toaster } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppShell } from "./app-shell";
export function Providers({ children }: { children: React.ReactNode }) {
  const [printTheme, setPrintTheme] = useState<string>();
  useEffect(() => {
    let restoreFrame = 0;
    const beforePrint = () => {
      cancelAnimationFrame(restoreFrame);
      const currentTheme = document.documentElement.classList.contains("dark")
        ? "dark"
        : "light";
      // Printing can temporarily report a light OS color scheme. Freeze the
      // screen theme without changing the user's stored theme preference.
      flushSync(() => setPrintTheme(currentTheme));
    };
    const afterPrint = () => {
      restoreFrame = requestAnimationFrame(() => setPrintTheme(undefined));
    };
    window.addEventListener("beforeprint", beforePrint);
    window.addEventListener("afterprint", afterPrint);
    return () => {
      cancelAnimationFrame(restoreFrame);
      window.removeEventListener("beforeprint", beforePrint);
      window.removeEventListener("afterprint", afterPrint);
    };
  }, []);
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      forcedTheme={printTheme}
    >
      <NextTopLoader color="#737373" showSpinner={false} />
      <Toaster>
        <TooltipProvider>
          <AppShell>{children}</AppShell>
        </TooltipProvider>
      </Toaster>
    </ThemeProvider>
  );
}
