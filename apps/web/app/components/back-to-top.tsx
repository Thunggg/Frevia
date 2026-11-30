"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { ArrowUp } from "@/components/icons";

type BackToTopProps = {
  variant?: "default" | "landing";
};

export function BackToTop({ variant = "default" }: BackToTopProps) {
  const t = useTranslations("home");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 400);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const surfaceClass =
    variant === "landing"
      ? "rounded-none border-black/15 bg-white/90 text-[#090a0c]/75 hover:border-[#0069d3] hover:text-[#0069d3] dark:border-white/15 dark:bg-[#121416]/90 dark:text-[#f0f2f5]/75 dark:hover:border-[#388efa] dark:hover:text-[#388efa]"
      : "rounded-full border-border/40 bg-background/80 text-foreground/60 shadow-lg hover:border-[#4fae2e]/30 hover:bg-[#4fae2e]/5 hover:text-[#4fae2e] hover:shadow-xl dark:border-white/10 dark:bg-white/[0.06] dark:text-foreground/50 dark:hover:border-[#4fae2e]/30 dark:hover:bg-[#4fae2e]/10 dark:hover:text-[#5bc03a]";

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className={`fixed bottom-6 right-6 z-50 flex size-11 items-center justify-center border backdrop-blur-md transition-all duration-300 ${surfaceClass} ${
        visible
          ? "translate-y-0 opacity-100"
          : "pointer-events-none translate-y-3 opacity-0"
      }`}
      aria-label={t("backToTop")}
    >
      <ArrowUp className="size-4.5" strokeWidth={2} />
    </button>
  );
}
