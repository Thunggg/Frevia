"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useEffect, useRef, useState, useTransition, type ElementType } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ChevronDown,
  ChevronRight,
  Languages,
  LogOut,
  Menu,
  MonitorSmartphone,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Shield,
  Sun,
  SwitchCamera,
  UserPlus,
} from "@/components/icons";
import { setLocaleCookie } from "@/i18n/actions";
import { isLocale, type Locale } from "@/i18n/config";
import { useMarketplaceRoleAction } from "@/hooks/use-marketplace-role-action";
import { canAccessAdminPortal } from "@/lib/admin-access";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/shadcn/avatar";
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from "@repo/ui/components/shadcn/sheet";

export type DashboardSidebarNavItem = {
  href: string;
  labelKey: string;
  icon: ElementType;
  matchPrefix?: boolean;
  matchPaths?: string[];
  exactMatchPaths?: string[];
  badge?: number | string;
};

export type DashboardSidebarProfileLink = {
  href?: string;
  onClick?: () => void;
  label: string;
  icon: ElementType;
};

type DashboardSidebarProps = {
  marketplaceRole: "CLIENT" | "FREELANCER";
  roleLabel: string;
  navItems: DashboardSidebarNavItem[];
  profileLinks: DashboardSidebarProfileLink[];
};

function isNavItemActive(
  item: DashboardSidebarNavItem,
  pathname: string,
  currentTab: string | null,
): boolean {
  const [targetPath = "", targetQuery = ""] = item.href.split("?");
  const targetTab = targetQuery
    ? new URLSearchParams(targetQuery).get("tab")
    : null;

  if (targetTab) {
    return pathname === targetPath && currentTab === targetTab;
  }

  if (item.exactMatchPaths?.includes(pathname)) {
    return true;
  }

  if (item.matchPaths?.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return true;
  }

  if (item.matchPrefix) {
    return (
      pathname === item.href ||
      (item.href !== "/freelancer" && pathname.startsWith(`${item.href}/`))
    );
  }

  return pathname === targetPath && !currentTab;
}

function SidebarNavLink({
  item,
  collapsed,
  onNavigate,
}: {
  item: DashboardSidebarNavItem;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const t = useTranslations("sidebar");

  const currentTab = searchParams.get("tab");
  const isActive = isNavItemActive(item, pathname, currentTab);
  const Icon = item.icon;
  const labelText = t(item.labelKey);

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      title={collapsed ? labelText : undefined}
      className={`group relative flex items-center gap-3 rounded-none border-l-2 px-3 py-2 text-[13px] transition-colors duration-150 ${
        isActive
          ? "border-l-[#0069d3] bg-[#ffffff] font-semibold text-[#090a0c] shadow-[inset_0_0_0_1px_rgba(9,10,12,0.08)] dark:border-l-[#388efa] dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]"
          : "border-l-transparent text-[#4b5563] hover:bg-[#ffffff]/80 hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:bg-[#1a1d21]/75 dark:hover:text-[#f0f2f5]"
      } ${collapsed ? "justify-center border-l-0 px-2" : ""}`}
    >
      <div className="relative shrink-0">
        <Icon
          className={`transition-colors ${
            isActive
              ? "text-[#0069d3] dark:text-[#388efa]"
              : "text-[#686c72] group-hover:text-[#090a0c] dark:text-[#9a9fa5] dark:group-hover:text-[#f0f2f5]"
          } ${collapsed ? "size-5" : "size-4"}`}
        />
        {collapsed && item.badge ? (
          <span className="absolute -top-1 -right-1 flex size-2 rounded-full bg-[#0069d3] ring-2 ring-[#f4f5f7] dark:bg-[#388efa] dark:ring-[#121416]" />
        ) : null}
      </div>

      {!collapsed && <span className="truncate">{labelText}</span>}

      {!collapsed && (
        <div className="ml-auto flex items-center gap-1.5">
          {item.badge ? (
            <span className="flex items-center justify-center rounded-none bg-[#0069d3] px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none tabular-nums text-[#fafafa] dark:bg-[#388efa] dark:text-[#090a0c]">
              {item.badge}
            </span>
          ) : !isActive ? (
            <ChevronRight className="size-3.5 text-[#686c72]/60 opacity-0 transition-opacity group-hover:opacity-100 dark:text-[#9a9fa5]/60" />
          ) : null}
        </div>
      )}
    </Link>
  );
}

/**
 * Shared editorial dashboard sidebar used across Client, Freelancer, and logged-in Forum routes.
 * Renders a collapsible desktop rail and a compact mobile top bar with a slide-out navigation drawer.
 */
export function DashboardSidebar({
  marketplaceRole,
  roleLabel,
  navItems,
  profileLinks,
}: DashboardSidebarProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const t = useTranslations("sidebar");
  const tCommon = useTranslations("common");
  const activeLocale = useLocale();
  const [isLocalePending, startLocaleTransition] = useTransition();
  const {
    me,
    isMarketplaceUser,
    hasTargetRole,
    isMeLoading,
    isPending: isRoleActionPending,
    actionLabel: roleActionLabel,
    executeRoleAction,
  } = useMarketplaceRoleAction(marketplaceRole);
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!profileOpen) return;

    const handleOutsideClick = (event: MouseEvent | TouchEvent) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target as Node)
      ) {
        setProfileOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setProfileOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [profileOpen]);

  const isDark = mounted && resolvedTheme === "dark";
  const displayName = me?.profile?.displayName ?? roleLabel;
  const initial = displayName.charAt(0).toUpperCase();
  const hasUnreadBadges = navItems.some((item) => Boolean(item.badge));

  const selectLocale = (nextLocale: string) => {
    if (!isLocale(nextLocale) || nextLocale === activeLocale) return;
    const targetLocale: Locale = nextLocale;
    startLocaleTransition(async () => {
      await setLocaleCookie(targetLocale);
      router.refresh();
    });
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    queryClient.clear();
    queryClient.setQueryData(["me"], null);
    router.push("/login");
    router.refresh();
  };

  const renderProfileMenuItems = (onClose: () => void) => (
    <>
      {profileLinks.map((link) => {
        const Icon = link.icon;
        if (link.onClick) {
          return (
            <button
              key={link.href ?? link.label}
              type="button"
              onClick={() => {
                onClose();
                link.onClick?.();
              }}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-none px-2.5 py-2 text-left text-xs text-[#4b5563] transition-colors hover:bg-[#f4f5f7] hover:text-[#090a0c] dark:text-[#e4e4e7] dark:hover:bg-[#1a1d21] dark:hover:text-[#fafafa]"
            >
              <Icon className="size-3.5 shrink-0" />
              <span className="truncate">{link.label}</span>
            </button>
          );
        }
        return (
          <Link
            key={link.href ?? link.label}
            href={link.href ?? "#"}
            onClick={onClose}
            className="flex items-center gap-2.5 rounded-none px-2.5 py-2 text-xs text-[#4b5563] transition-colors hover:bg-[#f4f5f7] hover:text-[#090a0c] dark:text-[#e4e4e7] dark:hover:bg-[#1a1d21] dark:hover:text-[#fafafa]"
          >
            <Icon className="size-3.5 shrink-0" />
            <span className="truncate">{link.label}</span>
          </Link>
        );
      })}
      <Link
        href="/sessions"
        onClick={onClose}
        className="flex items-center gap-2.5 rounded-none px-2.5 py-2 text-xs text-[#4b5563] transition-colors hover:bg-[#f4f5f7] hover:text-[#090a0c] dark:text-[#e4e4e7] dark:hover:bg-[#1a1d21] dark:hover:text-[#fafafa]"
      >
        <MonitorSmartphone className="size-3.5 shrink-0" />
        <span className="truncate">{t("sessions")}</span>
      </Link>
      {canAccessAdminPortal(me) && (
        <Link
          href="/admin"
          onClick={onClose}
          className="flex items-center gap-2.5 rounded-none px-2.5 py-2 text-xs font-medium text-[#0069d3] transition-colors hover:bg-[#0069d3]/8 dark:text-[#388efa] dark:hover:bg-[#388efa]/12"
        >
          <Shield className="size-3.5 shrink-0" />
          <span className="truncate">{tCommon("adminPortal")}</span>
        </Link>
      )}

      <div className="my-1.5 h-px bg-[#090a0c]/10 dark:bg-white/10" />

      {/* Theme switcher */}
      <div className="flex items-center justify-between px-2.5 py-1.5 text-xs text-[#686c72] dark:text-[#9a9fa5]">
        <span className="flex items-center gap-2.5 font-medium">
          {isDark ? (
            <Moon className="size-3.5 text-[#388efa]" />
          ) : (
            <Sun className="size-3.5 text-amber-600" />
          )}
          <span>{t("theme")}</span>
        </span>
        <div className="flex items-center gap-0.5 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-0.5 dark:border-white/12 dark:bg-[#1a1d21]">
          <button
            type="button"
            onClick={() => setTheme("light")}
            className={`flex size-6 cursor-pointer items-center justify-center rounded-none transition-colors ${
              !isDark
                ? "bg-[#090a0c] text-[#fafafa]"
                : "text-[#686c72] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:text-[#fafafa]"
            }`}
            title={t("lightMode")}
            aria-label={t("switchToLight")}
          >
            <Sun className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setTheme("dark")}
            className={`flex size-6 cursor-pointer items-center justify-center rounded-none transition-colors ${
              isDark
                ? "bg-[#fafafa] text-[#090a0c]"
                : "text-[#686c72] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:text-[#fafafa]"
            }`}
            title={t("darkMode")}
            aria-label={t("switchToDark")}
          >
            <Moon className="size-3.5" />
          </button>
        </div>
      </div>

      {/* Language switcher */}
      <div className="flex items-center justify-between px-2.5 py-1.5 text-xs text-[#686c72] dark:text-[#9a9fa5]">
        <span className="flex items-center gap-2.5 font-medium">
          <Languages className="size-3.5 text-[#0069d3] dark:text-[#388efa]" />
          <span>{t("language")}</span>
        </span>
        <div className="flex items-center gap-0.5 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-0.5 dark:border-white/12 dark:bg-[#1a1d21]">
          <button
            type="button"
            onClick={() => selectLocale("en")}
            disabled={isLocalePending}
            className={`flex h-6 cursor-pointer items-center justify-center rounded-none px-2 font-mono text-[10.5px] font-semibold transition-colors ${
              activeLocale === "en"
                ? "bg-[#090a0c] text-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c]"
                : "text-[#686c72] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:text-[#fafafa]"
            }`}
            title="English"
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => selectLocale("vi")}
            disabled={isLocalePending}
            className={`flex h-6 cursor-pointer items-center justify-center rounded-none px-2 font-mono text-[10.5px] font-semibold transition-colors ${
              activeLocale === "vi"
                ? "bg-[#090a0c] text-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c]"
                : "text-[#686c72] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:text-[#fafafa]"
            }`}
            title="Tiếng Việt"
          >
            VI
          </button>
        </div>
      </div>

      <div className="my-1.5 h-px bg-[#090a0c]/10 dark:bg-white/10" />

      {isMarketplaceUser && (
        <>
          <button
            type="button"
            disabled={isMeLoading || isRoleActionPending}
            onClick={() => {
              void executeRoleAction().then((didUpdate) => {
                if (didUpdate) onClose();
              });
            }}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-none px-2.5 py-2 text-xs font-medium text-[#090a0c] transition-colors hover:bg-[#f4f5f7] disabled:cursor-not-allowed disabled:opacity-50 dark:text-[#f0f2f5] dark:hover:bg-[#1a1d21]"
          >
            {hasTargetRole ? (
              <SwitchCamera className="size-3.5 shrink-0 text-[#0069d3] dark:text-[#388efa]" />
            ) : (
              <UserPlus className="size-3.5 shrink-0 text-[#0069d3] dark:text-[#388efa]" />
            )}
            <span className="truncate">{roleActionLabel}</span>
          </button>
          <div className="my-1.5 h-px bg-[#090a0c]/10 dark:bg-white/10" />
        </>
      )}

      <button
        type="button"
        onClick={() => {
          onClose();
          void logout();
        }}
        className="flex w-full cursor-pointer items-center gap-2.5 rounded-none px-2.5 py-2 text-xs font-medium text-[#e7000b] transition-colors hover:bg-[#e7000b]/10 dark:text-[#ff6467] dark:hover:bg-[#ff6467]/12"
      >
        <LogOut className="size-3.5 shrink-0" />
        <span>{t("logout")}</span>
      </button>
    </>
  );

  return (
    <>
      {/* ── Mobile Top Bar ── */}
      <div className="flex h-14 w-full shrink-0 items-center justify-between border-b border-[#090a0c]/12 bg-[#ffffff] px-4 md:hidden dark:border-white/10 dark:bg-[#090a0c]">
        <div className="flex items-center gap-2.5">
          <Link href="/" className="flex shrink-0 items-center">
            <span className="font-aquire text-2xl tracking-tight text-[#090a0c] dark:text-[#f0f2f5]">
              frevia
            </span>
          </Link>
          <span className="border border-[#090a0c]/12 bg-[#f4f5f7] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#686c72] dark:border-white/12 dark:bg-[#121416] dark:text-[#9a9fa5]">
            {roleLabel}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label={t("expand")}
          className="relative flex size-9 cursor-pointer items-center justify-center rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] text-[#090a0c] transition-colors hover:border-[#0069d3] hover:text-[#0069d3] dark:border-white/12 dark:bg-[#121416] dark:text-[#f0f2f5] dark:hover:border-[#388efa] dark:hover:text-[#388efa]"
        >
          <Menu className="size-4" />
          {hasUnreadBadges && (
            <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-[#0069d3] dark:bg-[#388efa]" />
          )}
        </button>
      </div>

      {/* ── Mobile Slide-Out Drawer ── */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          showCloseButton
          className="w-[272px] gap-0 rounded-none border-r border-[#090a0c]/12 bg-[#f4f5f7] p-0 dark:border-white/10 dark:bg-[#121416] sm:max-w-[272px]"
        >
          <SheetTitle className="sr-only">{roleLabel}</SheetTitle>
          <div className="flex h-14 shrink-0 items-center border-b border-[#090a0c]/12 px-5 dark:border-white/10">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="flex shrink-0 items-center"
            >
              <span className="font-aquire text-3xl tracking-tight text-[#090a0c] dark:text-[#f0f2f5]">
                frevia
              </span>
            </Link>
          </div>

          <div className="border-b border-[#090a0c]/12 px-3 py-3 dark:border-white/10">
            <div className="flex items-center gap-3 border border-[#090a0c]/10 bg-[#ffffff] p-2.5 dark:border-white/10 dark:bg-[#1a1d21]">
              <Avatar className="size-8 shrink-0 rounded-none border border-[#090a0c]/15 dark:border-white/15">
                {me?.profile?.avatarUrl && (
                  <AvatarImage
                    src={me.profile.avatarUrl}
                    alt={displayName}
                    className="rounded-none object-cover"
                  />
                )}
                <AvatarFallback className="rounded-none bg-[#090a0c] font-mono text-[11px] font-semibold text-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c]">
                  {initial}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                  {displayName}
                </p>
                <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686c72] dark:text-[#9a9fa5]">
                  {roleLabel}
                </p>
              </div>
            </div>
          </div>

          <nav className="flex-1 overflow-y-auto px-2.5 py-4">
            <p className="mb-2 px-3 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#686c72] dark:text-[#9a9fa5]">
              {t("mainMenu")}
            </p>
            <div className="space-y-0.5">
              {navItems.map((item) => (
                <SidebarNavLink
                  key={item.href}
                  item={item}
                  collapsed={false}
                  onNavigate={() => setMobileOpen(false)}
                />
              ))}
            </div>

            <div className="mt-5 border-t border-[#090a0c]/10 pt-3 dark:border-white/10">
              {renderProfileMenuItems(() => setMobileOpen(false))}
            </div>
          </nav>
        </SheetContent>
      </Sheet>

      {/* ── Desktop Sticky Sidebar ── */}
      <aside
        className={`sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-[#090a0c]/12 bg-[#f4f5f7] transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:flex dark:border-white/10 dark:bg-[#121416] ${
          collapsed ? "w-[60px]" : "w-[236px]"
        }`}
      >
        {/* Logo & Collapse toggle */}
        <div
          className={`relative flex h-[61px] shrink-0 items-center border-b border-[#090a0c]/12 dark:border-white/10 ${
            collapsed ? "justify-center px-0" : "justify-between px-5"
          }`}
        >
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            {collapsed ? (
              <Image
                src="/frevia-mark.png"
                alt="Frevia"
                width={26}
                height={26}
                className="size-[26px] shrink-0 object-contain"
                priority
              />
            ) : (
              <span className="font-aquire text-3xl tracking-tight text-[#090a0c] dark:text-[#f0f2f5]">
                frevia
              </span>
            )}
          </Link>

          {!collapsed ? (
            <button
              type="button"
              suppressHydrationWarning
              onClick={() => setCollapsed(true)}
              title={t("collapse")}
              aria-label={t("collapse")}
              className="z-10 flex size-7 cursor-pointer items-center justify-center rounded-none border border-transparent text-[#686c72] transition-colors hover:border-[#090a0c]/12 hover:bg-[#ffffff] hover:text-[#0069d3] dark:text-[#9a9fa5] dark:hover:border-white/12 dark:hover:bg-[#1a1d21] dark:hover:text-[#388efa]"
            >
              <PanelLeftClose className="size-4" />
            </button>
          ) : (
            <button
              type="button"
              suppressHydrationWarning
              onClick={() => setCollapsed(false)}
              title={t("expand")}
              aria-label={t("expand")}
              className="absolute inset-0 z-20 flex cursor-pointer items-center justify-center bg-[#f4f5f7] opacity-0 transition-opacity hover:opacity-100 dark:bg-[#121416]"
            >
              <PanelLeftOpen className="size-5 text-[#090a0c] dark:text-[#f0f2f5]" />
            </button>
          )}
        </div>

        {/* Profile block */}
        <div className="border-b border-[#090a0c]/12 px-2.5 py-2.5 dark:border-white/10">
          <div ref={profileRef} className="relative">
            <button
              type="button"
              suppressHydrationWarning
              onClick={() => setProfileOpen((prev) => !prev)}
              className={`flex w-full cursor-pointer items-center gap-3 rounded-none border p-2 text-left transition-colors ${
                profileOpen
                  ? "border-[#090a0c]/15 bg-[#ffffff] dark:border-white/15 dark:bg-[#1a1d21]"
                  : "border-transparent hover:border-[#090a0c]/12 hover:bg-[#ffffff] dark:hover:border-white/12 dark:hover:bg-[#1a1d21]"
              } ${collapsed ? "justify-center px-1.5" : ""}`}
              aria-label={t("profileMenu")}
              aria-expanded={profileOpen}
            >
              <Avatar className="size-8 shrink-0 rounded-none border border-[#090a0c]/15 dark:border-white/15">
                {me?.profile?.avatarUrl && (
                  <AvatarImage
                    src={me.profile.avatarUrl}
                    alt={displayName}
                    className="rounded-none object-cover"
                  />
                )}
                <AvatarFallback className="rounded-none bg-[#090a0c] font-mono text-[11px] font-semibold text-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c]">
                  {initial}
                </AvatarFallback>
              </Avatar>
              {!collapsed && (
                <>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                      {displayName}
                    </p>
                    <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#686c72] dark:text-[#9a9fa5]">
                      {roleLabel}
                    </p>
                  </div>
                  <ChevronDown
                    className={`size-3.5 shrink-0 text-[#686c72] transition-transform dark:text-[#9a9fa5] ${
                      profileOpen ? "rotate-180" : ""
                    }`}
                  />
                </>
              )}
            </button>

            {/* Profile popover */}
            {profileOpen && (
              <div
                className={`absolute z-50 min-w-[216px] rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-1.5 shadow-[0_14px_36px_-10px_rgba(9,10,12,0.16)] dark:border-white/12 dark:bg-[#121416] dark:shadow-[0_16px_40px_-8px_rgba(0,0,0,0.65)] ${
                  collapsed ? "top-0 left-full ml-2" : "top-full right-0 left-0 mt-1"
                }`}
              >
                {renderProfileMenuItems(() => setProfileOpen(false))}
              </div>
            )}
          </div>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-4">
          {!collapsed && (
            <p className="mb-2 px-3 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#686c72] dark:text-[#9a9fa5]">
              {t("mainMenu")}
            </p>
          )}
          <div className="space-y-0.5">
            {navItems.map((item) => (
              <SidebarNavLink
                key={item.href}
                item={item}
                collapsed={collapsed}
              />
            ))}
          </div>
        </nav>
      </aside>
    </>
  );
}
