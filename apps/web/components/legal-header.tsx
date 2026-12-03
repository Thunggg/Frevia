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
    <header className="sticky top-0 z-50 border-b border-border bg-background/90 backdrop-blur-xl text-foreground transition-colors">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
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
                  className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors duration-150 ${
                    isActive
                      ? "bg-slate-100 text-gray-950 font-semibold dark:bg-zinc-800 dark:text-white"
                      : "text-gray-600 hover:bg-black/[0.04] hover:text-gray-950 dark:text-gray-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
                  }`}
                >
                  {t(`links.${link.labelKey}`)}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
