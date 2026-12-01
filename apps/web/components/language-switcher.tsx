"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@repo/ui/components/shadcn/dropdown-menu";
import { Check, Languages } from "@/components/icons";
import { setLocaleCookie } from "@/i18n/actions";
import { isLocale, locales, localeLabels, type Locale } from "@/i18n/config";

type LanguageSwitcherProps = {
  variant?: "default" | "editorial";
};

export function LanguageSwitcher({ variant = "default" }: LanguageSwitcherProps) {
  const activeLocale = useLocale();
  const t = useTranslations("language");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const selectLocale = (nextLocale: string) => {
    if (!isLocale(nextLocale) || nextLocale === activeLocale) return;

    const targetLocale: Locale = nextLocale;

    startTransition(async () => {
      await setLocaleCookie(targetLocale);
      router.refresh();
    });
  };

  const triggerClassName =
    variant === "editorial"
      ? "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-none border border-[#090a0c]/12 bg-transparent px-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#090a0c] transition-colors hover:border-[#0069d3] hover:text-[#0069d3] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/12 dark:text-[#fafafa] dark:hover:border-[#388efa] dark:hover:text-[#388efa]"
      : "cursor-pointer rounded-full p-2 text-foreground transition-colors hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-white/10";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t("switchTo")}
          disabled={isPending}
          className={triggerClassName}
        >
          <Languages className={variant === "editorial" ? "size-3.5" : "size-5"} />
          {variant === "editorial" ? (
            <span>{activeLocale.toUpperCase()}</span>
          ) : null}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className={variant === "editorial" ? "min-w-40 rounded-none" : "min-w-40"}
      >
        {locales.map((locale) => (
          <DropdownMenuItem
            key={locale}
            onSelect={() => selectLocale(locale)}
            className="cursor-pointer gap-2"
          >
            <Check
              className={`size-4 ${
                locale === activeLocale ? "opacity-100" : "opacity-0"
              }`}
            />
            {localeLabels[locale]}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
