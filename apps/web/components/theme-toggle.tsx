"use client";

import { useTheme } from "next-themes";
import { useTranslations } from "next-intl";
import { Moon, Sun } from "@/components/icons";
import * as React from "react";

type ThemeToggleProps = {
  variant?: "default" | "editorial";
};

export function ThemeToggle({ variant = "default" }: ThemeToggleProps) {
  const t = useTranslations("common");
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted && resolvedTheme === "dark";

  const buttonClassName =
    variant === "editorial"
      ? "inline-flex size-8 cursor-pointer items-center justify-center rounded-none border border-[#090a0c]/12 bg-transparent text-[#090a0c] transition-colors hover:border-[#0069d3] hover:text-[#0069d3] dark:border-white/12 dark:text-[#fafafa] dark:hover:border-[#388efa] dark:hover:text-[#388efa]"
      : "cursor-pointer rounded-full p-2 text-foreground transition-colors hover:bg-black/5 dark:hover:bg-white/10";

  const iconClass = variant === "editorial" ? "size-4" : "size-5";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className={buttonClassName}
      aria-label={
        isDark ? t("switchToLightMode") : t("switchToDarkMode")
      }
    >
      {isDark ? <Sun className={iconClass} /> : <Moon className={iconClass} />}
    </button>
  );
}
