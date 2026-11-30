"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { JobCategoryBrowseItemType } from "@shared/types";
import { RollupText } from "./rollup-text";
import { SplitWords } from "./split-words";

type HomeBentoRailProps = {
  stageRef: React.RefObject<HTMLElement | null>;
  stickyRef: React.RefObject<HTMLDivElement | null>;
  trackRef: React.RefObject<HTMLDivElement | null>;
  railIndex: number;
  categories: JobCategoryBrowseItemType[];
  onSelectCard: (index: number) => void;
};

const MATCH_FIT = [true, true, false, false] as const;
const CATEGORY_WIDTHS = [84, 62, 45, 34] as const;
const SCOPE_TYPES = ["base", "mod", "add", "add"] as const;
const BUDGET_BARS = [
  { width: 32, accent: false },
  { width: 58, accent: true },
  { width: 92, accent: false },
] as const;
const ALERT_ACTIVE = [true, true, false, true] as const;
const ROW_KEYS = ["r0", "r1", "r2", "r3"] as const;

export function HomeBentoRail({
  stageRef,
  stickyRef,
  trackRef,
  railIndex,
  categories,
  onSelectCard,
}: HomeBentoRailProps) {
  const t = useTranslations("home.landing.rail");

  const topCategories = [...categories]
    .sort((a, b) => b.jobCount - a.jobCount)
    .slice(0, ROW_KEYS.length);
  const maxCategoryJobs = Math.max(
    1,
    ...topCategories.map((category) => category.jobCount),
  );

  const getCardProps = (idx: number) => ({
    className: "bento-card",
    "data-active": railIndex === idx ? "true" : "false",
    "data-rev": true,
  });

  return (
    <section
      ref={stageRef}
      className="stage stage-rail"
      id="tim-freelancer"
      aria-label={t("title")}
    >
      <div ref={stickyRef} className="stage-sticky rail-sticky" id="railSticky">
        <div className="rail-head">
          <h2 className="display-head rail-title" data-split aria-label={t("title")}>
            <SplitWords text={t("title")} />
          </h2>
          <div className="rail-controls">
            <span className="mono-label" id="railHint">
              {t("scrollHint", { index: railIndex + 1 })}
            </span>
            <div className="rail-nav">
              <button
                type="button"
                className="rail-nav-btn"
                aria-label={t("prevCard")}
                onClick={() => onSelectCard(railIndex - 1)}
                disabled={railIndex <= 0}
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                className="rail-nav-btn"
                aria-label={t("nextCard")}
                onClick={() => onSelectCard(railIndex + 1)}
                disabled={railIndex >= 5}
              >
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <div className="rail-viewport">
          <div ref={trackRef} className="rail-track" id="railTrack">
            {/* 01: Smart Matching */}
            <article {...getCardProps(0)} style={{ "--d": "40ms" } as React.CSSProperties}>
              <div className="bento-card__head">
                <div className="bento-card__top">
                  <h3 className="bento-card__title">{t("cards.matching.title")}</h3>
                  <span className="mono-label">01</span>
                </div>
                <p className="bento-card__cap">{t("cards.matching.caption")}</p>
              </div>
              <div className="bento-ui">
                {ROW_KEYS.map((key, idx) => {
                  const fit = MATCH_FIT[idx] ?? false;
                  return (
                    <div className="mini-row" key={key}>
                      <div className="mini-row__main">
                        <span>{t(`cards.matching.rows.${key}.name`)}</span>
                        <span className="mini-row__sub">
                          {t(`cards.matching.rows.${key}.role`)}
                        </span>
                      </div>
                      <div className="mini-row__right">
                        <RollupText text={t(`cards.matching.rows.${key}.score`)} />
                        <span className={`v-chip ${fit ? "v-chip--pass" : "v-chip--wait"}`}>
                          <span className="v-chip__dot" />
                          {fit ? t("cards.matching.fitChip") : t("cards.matching.considerChip")}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </article>

            {/* 02: Job Categories (connected to DB categories when available) */}
            <article {...getCardProps(1)} style={{ "--d": "90ms" } as React.CSSProperties}>
              <div className="bento-card__head">
                <div className="bento-card__top">
                  <h3 className="bento-card__title">{t("cards.categories.title")}</h3>
                  <span className="mono-label">02</span>
                </div>
                <p className="bento-card__cap">{t("cards.categories.caption")}</p>
              </div>
              <div className="bento-ui">
                <div className="mini-bars">
                  {topCategories.length > 0
                    ? topCategories.map((category, idx) => {
                        const widthPct = Math.max(
                          24,
                          Math.round((category.jobCount / maxCategoryJobs) * 88),
                        );
                        return (
                          <Link
                            key={category.id}
                            href={`/job?category=${category.slug}`}
                            className="mini-bar-item mini-bar-link"
                          >
                            <div className="mini-bar-item__head">
                              <span className="truncate">{category.name}</span>
                              <span>
                                {t("cards.categories.jobsCountShort", {
                                  count: category.jobCount,
                                })}
                              </span>
                            </div>
                            <div className="mini-bar-track">
                              <div
                                className={`mini-bar-fill ${idx === 0 ? "mini-bar-fill--accent" : ""}`}
                                style={{ width: `${widthPct}%` }}
                              />
                            </div>
                          </Link>
                        );
                      })
                    : ROW_KEYS.map((key, idx) => (
                        <div className="mini-bar-item" key={key}>
                          <div className="mini-bar-item__head">
                            <span>{t(`cards.categories.fallback.${key}.name`)}</span>
                            <span>{t(`cards.categories.fallback.${key}.pct`)}</span>
                          </div>
                          <div className="mini-bar-track">
                            <div
                              className={`mini-bar-fill ${idx === 0 ? "mini-bar-fill--accent" : ""}`}
                              style={{ width: `${CATEGORY_WIDTHS[idx] ?? 50}%` }}
                            />
                          </div>
                        </div>
                      ))}
                </div>
              </div>
            </article>

            {/* 03: Project Scope Diff */}
            <article {...getCardProps(2)} style={{ "--d": "140ms" } as React.CSSProperties}>
              <div className="bento-card__head">
                <div className="bento-card__top">
                  <h3 className="bento-card__title">{t("cards.scope.title")}</h3>
                  <span className="mono-label">03</span>
                </div>
                <p className="bento-card__cap">{t("cards.scope.caption")}</p>
              </div>
              <div className="bento-ui">
                <div className="diff-list">
                  {ROW_KEYS.map((key, idx) => {
                    const lineType = SCOPE_TYPES[idx] ?? "base";
                    return (
                      <div
                        key={key}
                        className={`diff-line ${
                          lineType === "add"
                            ? "diff-line--add"
                            : lineType === "mod"
                              ? "diff-line--mod"
                              : ""
                        }`}
                      >
                        <span className="diff-tag">
                          {t(`cards.scope.lines.${key}.tag`)}
                        </span>
                        {t(`cards.scope.lines.${key}.text`)}
                      </div>
                    );
                  })}
                </div>
              </div>
            </article>

            {/* 04: Budget Range */}
            <article {...getCardProps(3)} style={{ "--d": "190ms" } as React.CSSProperties}>
              <div className="bento-card__head">
                <div className="bento-card__top">
                  <h3 className="bento-card__title">{t("cards.budget.title")}</h3>
                  <span className="mono-label">04</span>
                </div>
                <p className="bento-card__cap">{t("cards.budget.caption")}</p>
              </div>
              <div className="bento-ui">
                <div className="mini-bars">
                  {BUDGET_BARS.map((bar, idx) => {
                    const key = ROW_KEYS[idx] ?? "r0";
                    return (
                      <div className="mini-bar-item" key={key}>
                        <div className="mini-bar-item__head">
                          <span>{t(`cards.budget.rows.${key}.label`)}</span>
                          <span>{t(`cards.budget.rows.${key}.value`)}</span>
                        </div>
                        <div className="mini-bar-track">
                          <div
                            className={`mini-bar-fill ${bar.accent ? "mini-bar-fill--accent" : ""}`}
                            style={{ width: `${bar.width}%` }}
                          />
                          <div className="budget-marker" style={{ left: "58%" }} />
                        </div>
                      </div>
                    );
                  })}
                  <div className="mini-row" style={{ paddingTop: "8px" }}>
                    <span className="mini-row__sub">{t("cards.budget.suggestedLabel")}</span>
                    <span style={{ color: "var(--lp-accent)" }}>
                      {t("cards.budget.suggestedValue")}
                    </span>
                  </div>
                </div>
              </div>
            </article>

            {/* 05: Payment Milestones */}
            <article {...getCardProps(4)} style={{ "--d": "240ms" } as React.CSSProperties}>
              <div className="bento-card__head">
                <div className="bento-card__top">
                  <h3 className="bento-card__title">{t("cards.milestones.title")}</h3>
                  <span className="mono-label">05</span>
                </div>
                <p className="bento-card__cap">{t("cards.milestones.caption")}</p>
              </div>
              <div className="bento-ui">
                <div>
                  {ROW_KEYS.map((key) => (
                    <div className="mini-row" key={key}>
                      <span>{t(`cards.milestones.rows.${key}.label`)}</span>
                      <span>{t(`cards.milestones.rows.${key}.value`)}</span>
                    </div>
                  ))}
                </div>
                <div className="ledger-total">
                  <span>{t("cards.milestones.totalLabel")}</span>
                  <span>{t("cards.milestones.totalValue")}</span>
                </div>
              </div>
            </article>

            {/* 06: Job Alerts */}
            <article {...getCardProps(5)} style={{ "--d": "290ms" } as React.CSSProperties}>
              <div className="bento-card__head">
                <div className="bento-card__top">
                  <h3 className="bento-card__title">{t("cards.alerts.title")}</h3>
                  <span className="mono-label">06</span>
                </div>
                <p className="bento-card__cap">{t("cards.alerts.caption")}</p>
              </div>
              <div className="bento-ui">
                {ROW_KEYS.map((key, idx) => {
                  const active = ALERT_ACTIVE[idx] ?? false;
                  return (
                    <div className="mini-row" key={key}>
                      <div className="mini-row__main">
                        <span>{t(`cards.alerts.rows.${key}.label`)}</span>
                        <span className="mini-row__sub">
                          {t(`cards.alerts.rows.${key}.sub`)}
                        </span>
                      </div>
                      <span className={`v-chip ${active ? "v-chip--pass" : "v-chip--wait"}`}>
                        <span className="v-chip__dot" />
                        {active ? t("cards.alerts.onChip") : t("cards.alerts.pausedChip")}
                      </span>
                    </div>
                  );
                })}
              </div>
            </article>
          </div>
        </div>

        <div className="rail-foot">
          <div className="rail-ticks" role="group" aria-label={t("title")}>
            {Array.from({ length: 6 }, (_, idx) => {
              const isActive = idx === railIndex;
              const isPassed = idx < railIndex;
              return (
                <button
                  key={idx}
                  type="button"
                  className={`rail-tick ${isActive ? "is-active" : ""} ${isPassed ? "is-passed" : ""}`}
                  aria-label={t("scrollHint", { index: idx + 1 })}
                  aria-pressed={isActive}
                  onClick={() => onSelectCard(idx)}
                >
                  <span className="rail-tick__num">0{idx + 1}</span>
                  <span className="rail-tick__bar" aria-hidden="true" />
                </button>
              );
            })}
          </div>
          <div className="rail-meter" aria-hidden="true">
            <div className="rail-meter__fill" />
          </div>
        </div>
      </div>
    </section>
  );
}
