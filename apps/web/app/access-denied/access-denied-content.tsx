"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { RoleName, type GetMeResType } from "@shared/types";
import { ArrowUpRight, ShieldOff } from "@/components/icons";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { canAccessAdminPortal } from "@/lib/admin-access";
import { useMarketplaceRoleAction } from "@/hooks/use-marketplace-role-action";
import { Button } from "@repo/ui/components/shadcn/button";

type AccessDeniedContentProps = {
  user: GetMeResType | null;
  requiredRole?: string | null;
  from?: string | null;
};

export function AccessDeniedContent({
  user,
  requiredRole,
  from,
}: AccessDeniedContentProps) {
  const t = useTranslations("accessDenied");
  const tRole = useTranslations("roleName");

  const primaryRole =
    user?.roles.find((r) => r.isPrimary)?.name ?? user?.roles[0]?.name;

  const isStaffRole =
    Boolean(user) &&
    primaryRole !== RoleName.CLIENT &&
    primaryRole !== RoleName.FREELANCER;

  const {
    hasTargetRole,
    isPending: isRoleActionPending,
    actionLabel: marketplaceRoleActionLabel,
    executeRoleAction,
  } = useMarketplaceRoleAction(
    primaryRole === RoleName.FREELANCER ? "FREELANCER" : "CLIENT",
  );

  const requiredRoleLower = requiredRole?.toLowerCase();

  const isTargetOppositeMarketplaceRole =
    Boolean(user) &&
    !isStaffRole &&
    ((primaryRole === RoleName.CLIENT &&
      requiredRoleLower === "freelancer") ||
      (primaryRole === RoleName.FREELANCER &&
        requiredRoleLower === "client"));

  const primaryRoleLabel =
    primaryRole === RoleName.CLIENT
      ? tRole("CLIENT")
      : primaryRole === RoleName.FREELANCER
        ? tRole("FREELANCER")
        : primaryRole === RoleName.ADMIN
          ? tRole("ADMIN")
          : primaryRole === RoleName.EXPERT
            ? tRole("EXPERT")
            : primaryRole ?? t("userFallback");

  const requiredRoleLabel =
    requiredRoleLower === "client"
      ? tRole("CLIENT")
      : requiredRoleLower === "freelancer"
        ? tRole("FREELANCER")
        : requiredRoleLower === "admin"
          ? tRole("ADMIN")
          : requiredRoleLower === "expert"
            ? tRole("EXPERT")
            : requiredRole ?? t("requiredRoleFallback");

  const dashboardUrl =
    primaryRole === RoleName.CLIENT
      ? "/client/jobs"
      : primaryRole === RoleName.FREELANCER
        ? "/freelancer"
        : user && canAccessAdminPortal(user)
          ? "/admin"
          : "/forum";

  const dashboardLabel = t("goToDashboard", {
    role: primaryRoleLabel,
  });

  return (
    <div className="flex min-h-dvh flex-col bg-[#ffffff] font-sans text-[#090a0c] dark:bg-[#090a0c] dark:text-[#f0f2f5]">
      <header className="sticky top-0 z-40 border-b border-[#090a0c]/12 bg-[#ffffff]/90 backdrop-blur-xl dark:border-white/10 dark:bg-[#090a0c]/90">
        <div className="mx-auto flex h-[61px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-8 lg:px-14">
          <Link href="/" className="flex shrink-0 items-center">
            <span className="font-aquire text-3xl tracking-tight text-[#090a0c] dark:text-[#f0f2f5]">
              frevia
            </span>
          </Link>
          <div className="flex items-center gap-1.5">
            <LanguageSwitcher variant="editorial" />
            <ThemeToggle variant="editorial" />
          </div>
        </div>
      </header>

      <main className="editorial-grid-backdrop flex flex-1 items-center justify-center p-4 sm:p-8 lg:p-12">
        <div className="relative w-full max-w-xl border border-[#090a0c]/12 bg-[#ffffff] p-8 sm:p-12 dark:border-white/10 dark:bg-[#121416]">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-px -left-px size-2.5 border-t-2 border-l-2 border-[#e7000b] dark:border-[#ff6467]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-px -right-px size-2.5 border-t-2 border-r-2 border-[#e7000b] dark:border-[#ff6467]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-px -left-px size-2.5 border-b-2 border-l-2 border-[#e7000b] dark:border-[#ff6467]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-px -right-px size-2.5 border-b-2 border-r-2 border-[#e7000b] dark:border-[#ff6467]"
          />

          <div className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#f1f4f7] px-3 py-1 font-mono text-[11px] uppercase tracking-[0.08em] text-[#686c72] dark:bg-[#1b1d20] dark:text-[#9a9fa5]">
              <span className="size-1.5 rounded-full bg-[#e7000b] dark:bg-[#ff6467]" />
              {t("badge")}
            </span>
            <span className="font-mono text-xs tabular-nums tracking-[0.12em] text-[#686c72] dark:text-[#9a9fa5]">
              HTTP // 403
            </span>
          </div>

          <div className="mt-7">
            <div className="mb-4 flex size-11 items-center justify-center border border-[#e7000b]/25 bg-[#e7000b]/8 text-[#e7000b] dark:border-[#ff6467]/30 dark:bg-[#ff6467]/12 dark:text-[#ff6467]">
              <ShieldOff className="size-5" />
            </div>

            <h1 className="text-3xl font-medium tracking-[-0.03em] text-[#090a0c] sm:text-4xl dark:text-[#f0f2f5]">
              {t("title")}
            </h1>

            <p className="mt-3 text-sm leading-relaxed text-[#4b5563] sm:text-[15px] dark:text-[#9a9fa5]">
              {!user ? (
                t("unauthenticatedMessage")
              ) : (
                t.rich("requiredAccount", {
                  role: requiredRoleLabel,
                  current: primaryRoleLabel,
                  strong: (chunks) => (
                    <strong className="inline-block border border-[#090a0c]/12 bg-[#f4f5f7] px-1.5 py-0.5 font-mono text-xs font-semibold uppercase tracking-[0.04em] text-[#090a0c] dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5]">
                      {chunks}
                    </strong>
                  ),
                })
              )}
            </p>
          </div>

          <div className="mt-8 flex w-full flex-col gap-3 border-t border-[#090a0c]/10 pt-6 sm:flex-row sm:flex-wrap sm:items-center dark:border-white/10">
            {!user ? (
              <>
                <Button
                  asChild
                  className="group h-11 rounded-none border border-[#090a0c] bg-[#090a0c] px-6 text-sm font-medium text-[#fafafa] shadow-none transition-colors duration-[160ms] hover:border-[#0069d3] hover:bg-[#0069d3] dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                >
                  <Link
                    href={
                      from
                        ? `/login?redirect=${encodeURIComponent(from)}`
                        : "/login"
                    }
                  >
                    <span>{t("signInNow")}</span>
                    <ArrowUpRight className="size-4" />
                  </Link>
                </Button>

                <Button
                  asChild
                  variant="outline"
                  className="h-11 rounded-none border border-[#090a0c]/15 bg-transparent px-6 text-sm font-medium text-[#090a0c] shadow-none transition-colors duration-[160ms] hover:border-[#090a0c] hover:bg-[#f4f5f7] dark:border-white/15 dark:text-[#fafafa] dark:hover:border-white/40 dark:hover:bg-[#1a1d21]"
                >
                  <Link href="/">{t("backHome")}</Link>
                </Button>
              </>
            ) : (
              <>
                <Button
                  asChild
                  className="group h-11 rounded-none border border-[#090a0c] bg-[#090a0c] px-6 text-sm font-medium text-[#fafafa] shadow-none transition-colors duration-[160ms] hover:border-[#0069d3] hover:bg-[#0069d3] dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                >
                  <Link href={dashboardUrl}>
                    <span>{dashboardLabel}</span>
                    <ArrowUpRight className="size-4" />
                  </Link>
                </Button>

                {isTargetOppositeMarketplaceRole && (
                  <Button
                    variant="outline"
                    className="h-11 cursor-pointer rounded-none border border-[#090a0c]/15 bg-transparent px-6 text-sm font-medium text-[#090a0c] shadow-none transition-colors duration-[160ms] hover:border-[#090a0c] hover:bg-[#f4f5f7] dark:border-white/15 dark:text-[#fafafa] dark:hover:border-white/40 dark:hover:bg-[#1a1d21]"
                    onClick={() => void executeRoleAction(from)}
                    disabled={isRoleActionPending}
                  >
                    {hasTargetRole
                      ? t("switchToRole", { role: requiredRoleLabel })
                      : marketplaceRoleActionLabel}
                  </Button>
                )}

                {isStaffRole && (
                  <Button
                    asChild
                    variant="outline"
                    className="h-11 rounded-none border border-[#090a0c]/15 bg-transparent px-6 text-sm font-medium text-[#090a0c] shadow-none transition-colors duration-[160ms] hover:border-[#090a0c] hover:bg-[#f4f5f7] dark:border-white/15 dark:text-[#fafafa] dark:hover:border-white/40 dark:hover:bg-[#1a1d21]"
                  >
                    <Link href="/">{t("backHome")}</Link>
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
