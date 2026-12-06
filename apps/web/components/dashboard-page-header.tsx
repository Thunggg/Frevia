import type { ReactNode } from "react";

export interface DashboardPageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  breadcrumb?: ReactNode;
  eyebrow?: ReactNode;
  badge?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  containerClassName?: string;
}

/**
 * Shared white-surface editorial header band for both Client and Freelancer dashboard pages.
 */
export function DashboardPageHeader({
  title,
  description,
  breadcrumb,
  eyebrow,
  badge,
  meta,
  actions,
  children,
  containerClassName,
}: DashboardPageHeaderProps) {
  return (
    <header className="border-b border-[#090a0c]/12 bg-[#ffffff] font-sans text-[#090a0c] dark:border-white/10 dark:bg-[#090a0c] dark:text-[#f0f2f5]">
      <div
        className={[
          "mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-8 lg:px-10",
          containerClassName,
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {breadcrumb ? <div className="mb-3">{breadcrumb}</div> : null}
        {eyebrow ? <div className="mb-2">{eyebrow}</div> : null}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="display-head text-2xl font-semibold tracking-tight text-[#090a0c] sm:text-3xl dark:text-[#f0f2f5]">
                {title}
              </h1>
              {badge}
            </div>
            {description ? (
              <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-[#4b5563] sm:text-sm dark:text-[#e4e4e7]">
                {description}
              </p>
            ) : null}
            {meta ? <div className="mt-2">{meta}</div> : null}
          </div>

          {actions ? (
            <div className="flex shrink-0 flex-wrap items-center gap-2.5">
              {actions}
            </div>
          ) : null}
        </div>

        {children ? <div className="mt-5">{children}</div> : null}
      </div>
    </header>
  );
}
