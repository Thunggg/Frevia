"use client";

import type { ReactNode } from "react";
import { AlertCircle, Loader2, ShieldCheck, Sparkles } from "lucide-react";

/**
 * Wraps the Title + Content fields with a vertical up-and-down AI laser scan
 * effect while moderation is running.
 */
export function AiModerationScanBox({
  scanning,
  scanningLabel,
  children,
}: {
  scanning: boolean;
  scanningLabel: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`relative rounded-none transition-all duration-300 ${
        scanning
          ? "p-3 ring-2 ring-sky-500/60 bg-sky-500/[0.03]"
          : ""
      }`}
    >
      <style>{`
        @keyframes freviaAiScanY {
          0% { transform: translateY(0%); }
          50% { transform: translateY(calc(100% - 48px)); }
          100% { transform: translateY(0%); }
        }
      `}</style>

      {children}

      {scanning ? (
        <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-none bg-sky-950/[0.04]">
          {/* Vertical sweeping laser beam */}
          <div
            className="absolute inset-x-0 top-0 h-full"
            style={{ animation: "freviaAiScanY 1.8s ease-in-out infinite" }}
          >
            <div className="h-12 w-full border-b-2 border-sky-400 bg-gradient-to-b from-transparent via-sky-400/25 to-sky-500/45 shadow-[0_6px_22px_rgba(56,189,248,0.55)]" />
          </div>

          {/* Floating AI scanning pill */}
          <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 rounded-none bg-slate-900/85 px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-white ring-1 ring-sky-400/40 backdrop-blur-sm">
            <Sparkles className="size-3 animate-pulse text-sky-400" />
            <span>{scanningLabel}</span>
            <Loader2 className="size-3 animate-spin text-sky-300" />
          </div>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Inline red alert shown directly inside the form when AI moderation rejects
 * or fails (no toast needed).
 */
export function AiModerationInlineError({
  message,
  title,
}: {
  message: string | null;
  title?: string;
}) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-none border border-red-500/40 bg-red-500/10 p-3.5 text-sm text-red-600 dark:text-red-400"
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 space-y-0.5">
        {title ? (
          <p className="text-xs font-semibold uppercase tracking-wide">
            {title}
          </p>
        ) : null}
        <p className="text-xs leading-relaxed sm:text-sm">{message}</p>
      </div>
    </div>
  );
}

/**
 * Status banner displayed during AI moderation scan.
 */
export function AiModerationScanningBanner({
  scanning,
  title,
  description,
}: {
  scanning: boolean;
  title: string;
  description: string;
}) {
  if (!scanning) return null;
  return (
    <div className="flex items-center gap-2.5 rounded-none border border-sky-500/30 bg-sky-500/10 p-3 text-xs text-sky-800 dark:text-sky-200">
      <div className="flex size-7 shrink-0 items-center justify-center rounded-none bg-sky-500/20 text-sky-600 dark:text-sky-300">
        <ShieldCheck className="size-4 animate-pulse" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        <p className="text-[11px] text-sky-700/80 dark:text-sky-300/80">
          {description}
        </p>
      </div>
      <Loader2 className="size-4 shrink-0 animate-spin text-sky-600 dark:text-sky-300" />
    </div>
  );
}
