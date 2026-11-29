"use client";

import { ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SiteFooter() {
  function scrollToTop() {
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  return (
    <>
      <footer className="mx-auto mt-auto w-full max-w-6xl px-4 pt-4 pb-24 text-sm text-muted-foreground sm:px-6 md:pb-6 print:hidden">
        <div className="flex flex-col gap-4 border-t pt-5 md:flex-row md:items-center md:justify-between">
          <p>慢慢記錄，不必完美。</p>
          <div className="flex flex-wrap items-center justify-between gap-3 md:justify-end">
            <p>
              © 2026{" "}
              <a
                href="https://link.canis.world/"
                className="underline underline-offset-4 hover:text-foreground"
              >
                Canis
              </a>
            </p>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={scrollToTop}
            >
              <ArrowUp />
              回到最上方
            </Button>
          </div>
        </div>
      </footer>
      <Button
        type="button"
        size="icon"
        className="fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 size-11 rounded-full shadow-lg md:hidden print:hidden"
        aria-label="回到最上方"
        onClick={scrollToTop}
      >
        <ArrowUp />
      </Button>
    </>
  );
}
