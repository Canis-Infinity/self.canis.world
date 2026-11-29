"use client";

import { ArrowUp } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

export function SiteFooter() {
  const [showScrollTop, setShowScrollTop] = useState(false);
  useEffect(() => {
    const updateVisibility = () => setShowScrollTop(window.scrollY > 400);
    updateVisibility();
    window.addEventListener("scroll", updateVisibility, { passive: true });
    return () => window.removeEventListener("scroll", updateVisibility);
  }, []);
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
      <footer className="mx-auto mt-auto w-full max-w-6xl px-4 pt-4 pb-24 text-sm text-muted-foreground sm:px-6 print:hidden">
        <div className="flex flex-col gap-2 border-t pt-4 md:flex-row md:items-center md:justify-between">
          <p>慢慢記錄，不必完美。</p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 md:justify-end">
            <p>
              © 2026{" "}
              <a
                href="https://link.canis.world/"
                className="rounded-sm underline decoration-current/50 underline-offset-4 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current"
              >
                Canis
              </a>
            </p>
            <button
              type="button"
              className="inline-flex min-h-11 items-center rounded-sm text-foreground underline decoration-current/50 underline-offset-4 transition-colors hover:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current"
              onClick={scrollToTop}
            >
              回到最上方
            </button>
          </div>
        </div>
      </footer>
      {showScrollTop && (
        <Button
          type="button"
          size="icon"
          variant="outline"
          className="fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 size-11 rounded-full border-border bg-background text-foreground shadow-sm hover:bg-muted focus-visible:ring-foreground/20 sm:right-6 print:hidden"
          aria-label="回到最上方"
          onClick={scrollToTop}
        >
          <ArrowUp />
        </Button>
      )}
    </>
  );
}
