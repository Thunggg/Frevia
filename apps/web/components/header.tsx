"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Menu, X } from "@/components/icons";
import { Button } from "@repo/ui/components/shadcn/button";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { useMe } from "@/hooks/use-auth";

export type UserRole = "GUEST" | "CLIENT" | "FREELANCER" | "STAFF";

export type HeaderProps = {
  role: UserRole;
  variant?: "default" | "landing";
};

type NavLinkKey =
  | "findWork"
  | "forum"
  | "policy"
  | "userAgreement";

export type NavLink = {
  href: string;
  labelKey: NavLinkKey;
  exact?: boolean;
};

export const legalNavLinks: NavLink[] = [
  { href: "/privacy-policy", labelKey: "policy" },
  { href: "/user-agreement", labelKey: "userAgreement" },
];

const guestLinks: NavLink[] = [
  { href: "/job", labelKey: "findWork" },
  { href: "/forum", labelKey: "forum" },
  ...legalNavLinks,
];

export function isNavLinkActive(link: NavLink, pathname: string) {
  if (link.exact) return pathname === link.href;
  return pathname === link.href || pathname.startsWith(`${link.href}/`);
}

function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex shrink-0 items-center gap-2 mr-1 sm:mr-3">
      <span className="text-3xl font-aquire tracking-tight sm:text-4xl">
        frevia
      </span>
    </Link>
  );
}

function HeaderNavigation({
  mobile = false,
  isLanding = false,
  onNavigate,
}: {
  mobile?: boolean;
  isLanding?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const useEditorialDesktop = !mobile && isLanding;

  return (
    <div className={mobile ? "space-y-1" : "hidden items-center gap-1 md:flex"}>
      {guestLinks.map((link) => {
        const isActive = isNavLinkActive(link, pathname);
        const linkStyleClass = useEditorialDesktop
          ? `rounded-none border-b-2 px-3.5 py-2 ${
              isActive
                ? "border-[#0069d3] text-[#090a0c] font-semibold dark:border-[#388efa] dark:text-[#f0f2f5]"
                : "border-transparent text-zinc-600 hover:text-[#090a0c] dark:text-zinc-400 dark:hover:text-[#f0f2f5]"
            }`
          : `rounded-full ${mobile ? "block px-4 py-2" : "px-3.5 py-1.5"} ${
              isActive
                ? "bg-slate-100 text-gray-950 font-semibold dark:bg-zinc-800 dark:text-white"
                : "text-gray-600 hover:bg-black/[0.04] hover:text-gray-950 dark:text-gray-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
            }`;

        return (
          <Link
            key={link.href}
            href={link.href}
            onClick={onNavigate}
            className={`text-sm font-medium transition-colors duration-150 ${linkStyleClass}`}
          >
            {t(`links.${link.labelKey}`)}
          </Link>
        );
      })}
    </div>
  );
}

export function Header({ role, variant = "default" }: HeaderProps) {
  const t = useTranslations("nav");
  const tCommon = useTranslations("common");
  const { data: me } = useMe();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const closeMenu = () => setIsMenuOpen(false);
  const isLanding = variant === "landing";

  // Header CHỈ dành cho khách (Guest). Các role đã đăng nhập (freelancer, client, admin) không hiển thị header này.
  if (role !== "GUEST" || Boolean(me)) {
    return null;
  }

  const loginLinkClass =
    "h-auto rounded-none border-0 bg-transparent px-3 py-2 text-sm font-medium text-zinc-600 shadow-none transition-colors duration-[160ms] hover:bg-transparent hover:text-[#090a0c] dark:text-zinc-400 dark:hover:bg-transparent dark:hover:text-[#fafafa]";
  const registerButtonClass =
    "h-auto rounded-none border border-[#090a0c] bg-[#090a0c] px-[18px] py-[10px] text-[14px] font-medium leading-tight text-[#fafafa] shadow-none transition-[background-color,border-color,color,box-shadow] duration-[160ms] ease-out hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-[#fafafa] hover:shadow-[0_0_16px_rgba(0,105,211,0.32)] dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa] dark:hover:shadow-[0_0_18px_rgba(56,142,250,0.35)]";

  return (
    <header className="sticky top-0 z-50 border-b border-black/12 bg-white/90 backdrop-blur-xl text-foreground transition-[background-color,border-color,color] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] dark:border-white/10 dark:bg-[#090a0c]/90">
      <div
        className={
          isLanding
            ? "flex w-full items-center justify-between gap-3 px-[var(--lp-gutter)] py-2.5"
            : "mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8"
        }
      >
        <div className="flex items-center gap-2 sm:gap-6">
          <Logo href="/" />
          <HeaderNavigation isLanding={isLanding} />
        </div>

        <div className="flex items-center justify-end gap-2 sm:gap-3">
          <div className="hidden items-center gap-2 md:flex">
            <LanguageSwitcher />
            <ThemeToggle />
            <Button variant="ghost" asChild className={loginLinkClass}>
              <Link href="/login">{t("login")}</Link>
            </Button>
            <Button asChild className={registerButtonClass}>
              <Link href="/register">{t("register")}</Link>
            </Button>
          </div>

          <button
            onClick={() => setIsMenuOpen((open) => !open)}
            className="rounded-full p-2 text-foreground/70 transition-colors hover:bg-black/[0.04] hover:text-foreground md:hidden dark:hover:bg-white/[0.06]"
            aria-label={t("toggleMenu")}
            aria-expanded={isMenuOpen}
          >
            {isMenuOpen ? (
              <X className="size-5" />
            ) : (
              <Menu className="size-5" />
            )}
          </button>
        </div>
      </div>

      {isMenuOpen && (
        <div className="space-y-3 border-t border-border/50 bg-white/98 p-4 backdrop-blur-xl shadow-xl md:hidden dark:border-white/[0.08] dark:bg-zinc-950/98">
          <HeaderNavigation mobile onNavigate={closeMenu} />
          <div className="flex flex-col gap-2 border-t border-border/50 pt-3 dark:border-white/[0.08]">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-medium text-muted-foreground">
                {tCommon("theme")}
              </span>
              <div className="flex items-center gap-1">
                <LanguageSwitcher />
                <ThemeToggle />
              </div>
            </div>
            <Button variant="ghost" asChild className={`w-full ${loginLinkClass}`}>
              <Link href="/login" onClick={closeMenu}>
                {t("login")}
              </Link>
            </Button>
            <Button asChild className={`w-full ${registerButtonClass}`}>
              <Link href="/register" onClick={closeMenu}>
                {t("register")}
              </Link>
            </Button>
          </div>
        </div>
      )}
      {isLanding ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px origin-left bg-[var(--lp-accent)] will-change-transform"
          style={{ transform: "scaleX(var(--scroll-progress, 0))" }}
        />
      ) : null}
    </header>
  );
}
