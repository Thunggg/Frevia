import { getTranslations } from "next-intl/server";
import Link from "next/link";
import authServerRequest from "@/apiRequests/auth.server";
import { ArrowUpRight } from "@/components/icons";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { canAccessAdminPortal } from "@/lib/admin-access";
import { RoleName } from "@shared/types";

export default async function NotFound() {
  const user = await authServerRequest.getMe().catch(() => null);
  const primaryRole =
    user?.roles?.find((r) => r.isPrimary)?.name ?? user?.roles?.[0]?.name;

  let homeHref = "/";
  if (primaryRole === RoleName.CLIENT) {
    homeHref = "/client";
  } else if (primaryRole === RoleName.FREELANCER) {
    homeHref = "/freelancer";
  } else if (user && canAccessAdminPortal(user)) {
    homeHref = "/admin";
  }

  const showFindWork = !user || primaryRole === RoleName.FREELANCER;
  const findWorkHref =
    primaryRole === RoleName.FREELANCER
      ? "/freelancer/find-work/best-matches"
      : "/job";

  const t = await getTranslations("notFound");

  return (
    <div className="flex min-h-dvh flex-col bg-[#ffffff] font-sans text-[#090a0c] dark:bg-[#090a0c] dark:text-[#f0f2f5]">
      <header className="sticky top-0 z-40 border-b border-[#090a0c]/12 bg-[#ffffff]/90 backdrop-blur-xl dark:border-white/10 dark:bg-[#090a0c]/90">
        <div className="mx-auto flex h-[61px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-8 lg:px-14">
          <Link href={homeHref} className="flex shrink-0 items-center">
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
            className="pointer-events-none absolute -top-px -left-px size-2.5 border-t-2 border-l-2 border-[#0069d3] dark:border-[#388efa]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-px -right-px size-2.5 border-t-2 border-r-2 border-[#0069d3] dark:border-[#388efa]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-px -left-px size-2.5 border-b-2 border-l-2 border-[#0069d3] dark:border-[#388efa]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-px -right-px size-2.5 border-b-2 border-r-2 border-[#0069d3] dark:border-[#388efa]"
          />

          <div className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#f1f4f7] px-3 py-1 font-mono text-[11px] uppercase tracking-[0.08em] text-[#686c72] dark:bg-[#1b1d20] dark:text-[#9a9fa5]">
              <span className="size-1.5 rounded-full bg-[#0069d3] dark:bg-[#388efa]" />
              {t("errorBadge")}
            </span>
            <span className="font-mono text-xs tabular-nums tracking-[0.12em] text-[#686c72] dark:text-[#9a9fa5]">
              HTTP // 404
            </span>
          </div>

          <div className="mt-7">
            <p
              aria-hidden="true"
              className="font-mono text-6xl font-medium tracking-tighter text-[#090a0c]/12 select-none sm:text-7xl dark:text-white/12"
            >
              404
            </p>
            <h1 className="mt-2 text-3xl font-medium tracking-[-0.03em] text-[#090a0c] sm:text-4xl dark:text-[#f0f2f5]">
              {t("title")}
            </h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-[#4b5563] sm:text-[15px] dark:text-[#9a9fa5]">
              {t("description")}
            </p>
          </div>

          <div className="mt-8 flex flex-col gap-3 border-t border-[#090a0c]/10 pt-6 sm:flex-row sm:items-center dark:border-white/10">
            <Link
              href={homeHref}
              className="group inline-flex h-11 items-center justify-center gap-2 rounded-none border border-[#090a0c] bg-[#090a0c] px-6 text-sm font-medium text-[#fafafa] transition-colors duration-[160ms] hover:border-[#0069d3] hover:bg-[#0069d3] dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
            >
              <span>{t("goHome")}</span>
              <ArrowUpRight className="size-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>

            {showFindWork && (
              <Link
                href={findWorkHref}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-none border border-[#090a0c]/15 bg-transparent px-6 text-sm font-medium text-[#090a0c] transition-colors duration-[160ms] hover:border-[#090a0c] hover:bg-[#f4f5f7] dark:border-white/15 dark:text-[#fafafa] dark:hover:border-white/40 dark:hover:bg-[#1a1d21]"
              >
                {t("findWork")}
              </Link>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
