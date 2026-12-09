"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Header,
  isNavLinkActive,
  legalNavLinks,
  type UserRole,
} from "@/components/header";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { useMe } from "@/hooks/use-auth";

type LegalHeaderProps = {
  role: UserRole;
};

/**
 * Renders the standard guest header for unauthenticated visitors and falls back
 * to a compact legal navigation bar with language and theme controls for
 * signed-in users on standalone legal pages.
 */
export function LegalHeader({ role }: LegalHeaderProps) {
  const { data: me } = useMe();
  const pathname = usePathname();
  const t = useTranslations("nav");
  const isGuest = role === "GUEST" && !me;

  if (isGuest) {
    return <Header role="GUEST" variant="landing" />;
  }

  return (
    <header className="sticky top-0 z-50 border-b border-black/12 bg-white/90 backdrop-blur-xl text-[#090a0c] transition-colors dark:border-white/10 dark:bg-[#090a0c]/90 dark:text-[#f0f2f5]">
      <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-3 px-4 py-2.5 sm:px-8 lg:px-[var(--lp-gutter)]">
        <div className="flex items-center gap-2 sm:gap-6">
          <Link href="/" className="flex shrink-0 items-center gap-2">
            <span className="text-3xl font-aquire tracking-tight sm:text-4xl">
              frevia
            </span>
          </Link>
          <nav className="flex items-center gap-1">
            {legalNavLinks.map((link) => {
              const isActive = isNavLinkActive(link, pathname);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`rounded-none border-b-2 px-3.5 py-2 text-sm font-medium transition-colors duration-150 ${
                    isActive
                      ? "border-[#0069d3] font-semibold text-[#090a0c] dark:border-[#388efa] dark:text-[#f0f2f5]"
                      : "border-transparent text-zinc-600 hover:text-[#090a0c] dark:text-zinc-400 dark:hover:text-[#f0f2f5]"
                  }`}
                >
                  {t(`links.${link.labelKey}`)}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="flex items-center gap-1.5">
          <LanguageSwitcher variant="editorial" />
          <ThemeToggle variant="editorial" />
        </div>
      </div>
    </header>
  );
}
