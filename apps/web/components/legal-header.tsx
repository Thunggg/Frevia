"use client";

import Link from "next/link";
import { Header, type UserRole } from "@/components/header";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { useMe } from "@/hooks/use-auth";

type LegalHeaderProps = {
  role: UserRole;
};

/**
 * Renders the standard guest header for unauthenticated visitors and falls back
 * to a minimal top bar with language and theme controls for signed-in users on
 * standalone legal pages.
 */
export function LegalHeader({ role }: LegalHeaderProps) {
  const { data: me } = useMe();
  const isGuest = role === "GUEST" && !me;

  if (isGuest) {
    return <Header role="GUEST" variant="landing" />;
  }

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/90 backdrop-blur-xl text-foreground transition-colors">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <span className="text-3xl font-aquire tracking-tight sm:text-4xl">
            frevia
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
