"use client";

import "@/app/components/home-landing.css";
import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Clock,
  HelpCircle,
  Pencil,
  ShieldCheck,
} from "@/components/icons";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/shadcn/avatar";
import type { GetMeResType } from "@shared/types";

type HomeProfileSidebarProps = {
  user: GetMeResType | null;
  profileCompletionPercentage?: number;
};

export function HomeProfileSidebar({
  user,
  profileCompletionPercentage,
}: HomeProfileSidebarProps) {
  const t = useTranslations("homeProfileSidebar");
  const [reachMoreOpen, setReachMoreOpen] = useState(true);

  const displayName = user?.profile?.displayName || t("defaultName");
  const avatarUrl = user?.profile?.avatarUrl;
  const initial = displayName.charAt(0).toUpperCase();
  const completionPercent = Math.min(
    100,
    Math.max(
      0,
      Math.round(
        profileCompletionPercentage ??
          user?.profile?.profileCompletionPercent ??
          0,
      ),
    ),
  );

  return (
    <aside className="w-full shrink-0 space-y-4 font-sans lg:w-80">
      {/* 1. Profile Summary Card */}
      <div className="space-y-4 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-5">
        <div className="flex items-center gap-3.5">
          <Avatar className="size-13 shrink-0 rounded-none border border-[var(--lp-ring)]">
            {avatarUrl ? (
              <AvatarImage
                src={avatarUrl}
                alt={displayName}
                className="rounded-none object-cover"
              />
            ) : null}
            <AvatarFallback className="rounded-none bg-[var(--lp-inv-bg)] font-mono text-base font-semibold text-[var(--lp-inv-fg)]">
              {initial}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <Link
              href="/freelancer/profile"
              className="block truncate text-base font-medium tracking-[-0.02em] text-[var(--lp-fg)] transition-colors hover:text-[var(--lp-accent)]"
            >
              {displayName}
            </Link>
            <p className="mt-0.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--lp-accent)]">
              {t("defaultRoleBadge")}
            </p>
          </div>
        </div>

        {/* Profile Visibility */}
        <div className="space-y-1.5 border-t border-[var(--lp-ring)] pt-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--lp-fg-muted)]">
              {t("profileVisibility")}
            </span>
            <Link
              href="/freelancer/profile"
              className="text-[var(--lp-fg-muted)] transition-colors hover:text-[var(--lp-accent)]"
              title={t("editVisibilityTitle")}
            >
              <Pencil className="size-3.5" />
            </Link>
          </div>
          <p className="text-xs font-medium text-[var(--lp-fg)]">
            {t("visibilityPublic")}
          </p>
        </div>

        {/* Complete your profile */}
        <div className="space-y-2 border-t border-[var(--lp-ring)] pt-3">
          <div className="flex items-center justify-between text-xs">
            <Link
              href="/freelancer/profile"
              className="font-medium text-[var(--lp-fg)] transition-colors hover:text-[var(--lp-accent)]"
            >
              {t("completeProfile")}
            </Link>
            <span className="font-mono text-xs font-semibold tabular-nums text-[var(--lp-fg)]">
              {completionPercent}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={completionPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-1.5 w-full overflow-hidden rounded-none border border-[var(--lp-ring,rgba(9,10,12,0.12))] bg-[var(--lp-surface,#f4f5f7)]"
          >
            <div
              className="h-full rounded-none bg-[var(--lp-accent,#0069d3)] transition-all duration-500"
              style={{
                width: `${completionPercent}%`,
                backgroundColor: "var(--lp-accent, #0069d3)",
              }}
            />
          </div>
        </div>
      </div>

      {/* 2. Identity Verification Card */}
      <div className="space-y-3 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] p-5">
        <div className="flex items-center gap-2 text-sm font-medium tracking-[-0.01em] text-[var(--lp-fg)]">
          <ShieldCheck className="size-4 text-[var(--lp-accent)]" />
          <span>{t("identityVerification")}</span>
        </div>
        <p className="text-xs leading-relaxed text-[var(--lp-fg-muted)]">
          {t("identityDescription")}
        </p>
        <Link
          href="/freelancer/profile?tab=identity"
          className="inline-flex items-center gap-1.5 pt-1 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--lp-accent)] transition-opacity hover:opacity-80"
        >
          <span>{t("getIdvBadge")}</span>
          <ArrowUpRight className="size-3.5" />
        </Link>
      </div>

      {/* 3. Reach More Clients Card */}
      <div className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-5">
        <button
          type="button"
          onClick={() => setReachMoreOpen(!reachMoreOpen)}
          className="flex w-full cursor-pointer items-center justify-between text-left text-sm font-medium tracking-[-0.01em] text-[var(--lp-fg)]"
        >
          <span>{t("reachMoreClients")}</span>
          {reachMoreOpen ? (
            <ChevronUp className="size-4 text-[var(--lp-fg-muted)]" />
          ) : (
            <ChevronDown className="size-4 text-[var(--lp-fg-muted)]" />
          )}
        </button>

        {reachMoreOpen && (
          <div className="mt-3 divide-y divide-[var(--lp-ring)] border-t border-[var(--lp-ring)] text-xs">
            {/* Work Now */}
            <div className="flex items-center justify-between py-2.5">
              <div className="flex items-center gap-2">
                <Clock className="size-3.5 text-[var(--lp-fg-muted)]" />
                <span className="text-[var(--lp-fg-sub)]">{t("workNow")}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--lp-fg-muted)]">
                  {t("statusOff")}
                </span>
                <Link
                  href="/freelancer/profile"
                  className="text-[var(--lp-fg-muted)] transition-colors hover:text-[var(--lp-accent)]"
                >
                  <Pencil className="size-3.5" />
                </Link>
              </div>
            </div>

            {/* Open for work */}
            <div className="flex items-center justify-between py-2.5">
              <div className="flex items-center gap-1.5">
                <span className="text-[var(--lp-fg-sub)]">
                  {t("openForWork")}
                </span>
                <HelpCircle className="size-3 text-[var(--lp-fg-muted)]" />
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--lp-fg-muted)]">
                  {t("statusOff")}
                </span>
                <Link
                  href="/freelancer/profile"
                  className="text-[var(--lp-fg-muted)] transition-colors hover:text-[var(--lp-accent)]"
                >
                  <Pencil className="size-3.5" />
                </Link>
              </div>
            </div>

            {/* Boost your profile */}
            <div className="flex items-center justify-between pt-2.5">
              <div className="flex items-center gap-1.5">
                <span className="text-[var(--lp-fg-sub)]">
                  {t("boostProfile")}
                </span>
                <HelpCircle className="size-3 text-[var(--lp-fg-muted)]" />
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--lp-fg-muted)]">
                  {t("statusOff")}
                </span>
                <Link
                  href="/freelancer/profile"
                  className="text-[var(--lp-fg-muted)] transition-colors hover:text-[var(--lp-accent)]"
                >
                  <Pencil className="size-3.5" />
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
