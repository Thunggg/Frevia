"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";

import styles from "./auth-shell.module.css";

const SCENE_SLIDES = [
  { key: "login", src: "/auth/login.jpg", positionClass: "object-center" },
  {
    key: "register",
    src: "/auth/register.jpg",
    positionClass: "object-[center_62%]",
  },
  { key: "forgot", src: "/auth/forgot.jpg", positionClass: "object-center" },
] as const;

export function AuthStageShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const tShell = useTranslations("auth.shell");
  const tLogin = useTranslations("auth.login");

  const isRegister = pathname.startsWith("/register");
  const isForgot = pathname.startsWith("/forgot-password");
  const isLogin = !isRegister && !isForgot;
  const activeKey = isRegister ? "register" : isForgot ? "forgot" : "login";
  const showThumb = isLogin || isRegister;

  return (
    <div className="relative flex min-h-[100svh] w-full items-center justify-center px-4 py-6 font-sans sm:py-10">
      {/* Technical 24px Grid Backdrop */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 -z-10 ${styles.authBackdrop}`}
      />

      {/* Floating Framed Split-Card */}
      <main
        className={`relative z-10 w-[92vw] max-w-[1000px] rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-[10px] shadow-[0_24px_80px_rgba(9,10,12,0.12)] dark:border-white/10 dark:bg-[#121416] dark:shadow-[0_24px_80px_rgba(0,0,0,0.65)] ${styles.reveal}`}
      >
        <div className="relative w-full overflow-hidden md:min-h-[620px]">
          {/* Sliding Form Column (Right on Login, Left on Register) */}
          <div
            className={`relative z-10 flex w-full flex-col bg-[#ffffff] p-6 transition-transform duration-[620ms] ease-[cubic-bezier(0.22,1,0.36,1)] sm:p-8 md:min-h-[620px] md:w-[56%] md:px-[40px] md:py-[32px] dark:bg-[#121416] ${
              isRegister ? "md:translate-x-0" : "md:translate-x-[78.571429%]"
            }`}
          >
            {/* Top Bar: Wordmark + Language & Theme Controls */}
            <div className="flex items-center justify-between gap-4">
              <Link
                href="/"
                className="inline-flex items-center text-[22px] leading-none tracking-[-0.04em] lowercase text-[#090a0c] transition-opacity hover:opacity-75 dark:text-[#fafafa]"
                style={{
                  fontFamily: '"Inter", var(--font-geist-sans), sans-serif',
                  fontWeight: 600,
                }}
              >
                frevia
              </Link>

              <div className="flex items-center gap-1.5">
                <LanguageSwitcher variant="editorial" />
                <ThemeToggle variant="editorial" />
              </div>
            </div>

            {/* Mode Switcher: Log in <-> Sign up */}
            <nav
              aria-label={tShell("authModeNav")}
              className="relative mt-5 grid grid-cols-2 border border-[#090a0c]/12 bg-[#f4f5f7] p-1 dark:border-white/12 dark:bg-[#1a1d21]"
            >
              {showThumb ? (
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-4px)] bg-[#090a0c] transition-transform duration-[460ms] ease-[cubic-bezier(0.22,1,0.36,1)] dark:bg-[#fafafa] ${
                    isRegister ? "translate-x-full" : "translate-x-0"
                  }`}
                />
              ) : null}

              <Link
                href="/login"
                prefetch
                className={`relative z-10 flex h-8 items-center justify-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.08em] transition-colors duration-200 ${
                  isLogin
                    ? "text-[#fafafa] dark:text-[#090a0c]"
                    : "text-[#686c72] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:text-[#fafafa]"
                }`}
              >
                <span
                  className={`size-1.5 rounded-full transition-colors ${
                    isLogin ? "bg-[#388efa]" : "bg-transparent"
                  }`}
                />
                <span>{tLogin("submit")}</span>
              </Link>

              <Link
                href="/register"
                prefetch
                className={`relative z-10 flex h-8 items-center justify-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.08em] transition-colors duration-200 ${
                  isRegister
                    ? "text-[#fafafa] dark:text-[#090a0c]"
                    : "text-[#686c72] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:text-[#fafafa]"
                }`}
              >
                <span
                  className={`size-1.5 rounded-full transition-colors ${
                    isRegister ? "bg-[#388efa]" : "bg-transparent"
                  }`}
                />
                <span>{tLogin("signUp")}</span>
              </Link>
            </nav>

            {/* Route Content (Heading + Form) */}
            <div key={pathname} className={`my-auto pt-6 ${styles.formSwap}`}>
              {children}
            </div>
          </div>

          {/* Sliding Crisp Photo Window (Left on Login, Right on Register) */}
          <aside
            aria-hidden="true"
            className={`hidden bg-[#090a0c] transition-transform duration-[620ms] ease-[cubic-bezier(0.22,1,0.36,1)] md:absolute md:inset-y-0 md:left-0 md:z-20 md:block md:w-[44%] overflow-hidden ${
              isRegister
                ? "md:translate-x-[127.272727%] md:border-l md:border-[#090a0c]/10 dark:md:border-white/10"
                : "md:translate-x-0 md:border-r md:border-[#090a0c]/10 dark:md:border-white/10"
            }`}
          >
            {SCENE_SLIDES.map((slide) => {
              const isActive = slide.key === activeKey;
              return (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={slide.key}
                  src={slide.src}
                  alt=""
                  className={`absolute inset-0 h-full w-full object-cover ${slide.positionClass} transition-[opacity,transform] duration-[620ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isActive
                      ? "scale-100 opacity-100"
                      : "pointer-events-none scale-[1.03] opacity-0"
                  }`}
                />
              );
            })}
          </aside>
        </div>
      </main>
    </div>
  );
}

type AuthPageIntroProps = {
  title: string;
  description: string;
  children: ReactNode;
};

export function AuthPageIntro({
  title,
  description,
  children,
}: AuthPageIntroProps) {
  return (
    <div>
      <h1
        className="text-[32px] font-medium leading-[1.15] tracking-[-1px] text-[#090a0c] dark:text-[#f0f2f5]"
        style={{
          fontFamily: '"Inter", var(--font-geist-sans), sans-serif',
          fontVariationSettings: '"opsz" 32',
        }}
      >
        {title}
      </h1>
      <p className="mt-2 text-[14px] leading-[1.55] text-[#686c72] dark:text-[#9a9fa5]">
        {description}
      </p>
      <div className="mt-6">{children}</div>
    </div>
  );
}
