"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { SplitWords } from "./split-words";

type HomeBandStageProps = {
  stageRef: React.RefObject<HTMLElement | null>;
  activeIndex: number;
  prefersReduced: boolean;
  onSelectChapter: (index: number) => void;
};

const CHAPTER_KEYS = ["c0", "c1", "c2"] as const;

const CLUSTER_BADGES = [
  { label: "01 · SCOPED", verified: false },
  { label: "02 · SYNCED", verified: false },
  { label: "03 · VERIFIED", verified: true },
] as const;

export function HomeBandStage({
  stageRef,
  activeIndex,
  prefersReduced,
  onSelectChapter,
}: HomeBandStageProps) {
  const t = useTranslations("home.landing.band");
  const showcaseRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number>(0);

  const handleCardKeyDown = (e: React.KeyboardEvent<HTMLElement>, idx: number) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelectChapter(idx);
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReduced) return;
    const el = showcaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    const px = (nx * 12).toFixed(2);
    const py = (ny * 12).toFixed(2);
    const rx = (-ny * 2).toFixed(2);
    const ry = (nx * 2.5).toFixed(2);

    if (rafRef.current) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = 0;
      el.style.setProperty("--cad-px", `${px}px`);
      el.style.setProperty("--cad-py", `${py}px`);
      el.style.setProperty("--cad-rx", `${rx}deg`);
      el.style.setProperty("--cad-ry", `${ry}deg`);
    });
  };

  const handleMouseLeave = () => {
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    const el = showcaseRef.current;
    if (!el) return;
    el.style.setProperty("--cad-px", "0px");
    el.style.setProperty("--cad-py", "0px");
    el.style.setProperty("--cad-rx", "0deg");
    el.style.setProperty("--cad-ry", "0deg");
  };

  const formattedStep = `WORKFLOW · 0${activeIndex + 1} / 03`;

  return (
    <section
      ref={stageRef}
      className="stage stage-band"
      id="tim-viec"
      aria-label={t("title")}
    >
      <div className="stage-sticky band-sticky">
        {/* Top Showcase Frame: Isometric CAD Exploded Assembly */}
        <div
          ref={showcaseRef}
          className="cad-showcase"
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
        >
          <div className="cad-stage-inner">
            <div className="cad-clusters">
              {/* Cluster 01: Wireframe Sheet */}
              <button
                type="button"
                className={`cad-cluster ${activeIndex === 0 ? "is-active" : ""}`}
                onClick={() => onSelectChapter(0)}
                aria-pressed={activeIndex === 0}
                aria-label={`${t("chapters.c0.idx")} - ${t("chapters.c0.title")}`}
              >
                <div className="cad-glow" />
                <svg
                  className="cad-svg"
                  viewBox="0 0 180 128"
                  fill="none"
                  aria-hidden="true"
                >
                  {/* Base datum grid projection */}
                  <path
                    d="M90 36 L152 67 L90 98 L28 67 Z"
                    className="cad-stroke-muted"
                    strokeDasharray="3 3"
                  />
                  {/* Floating wireframe sheet */}
                  <g className="cad-layer cad-layer--c1">
                    <path
                      d="M90 26 L150 56 L90 86 L30 56 Z"
                      className="cad-stroke cad-fill-plane"
                    />
                    {/* Internal spec ticks */}
                    <path
                      d="M58 56 L90 40 L122 56"
                      className="cad-stroke cad-draw"
                      pathLength={1}
                    />
                    <path
                      d="M72 63 L108 45"
                      className="cad-stroke cad-draw cad-draw--d1"
                      pathLength={1}
                    />
                    <path
                      d="M90 22 V30 M86 26 H94"
                      className="cad-stroke cad-draw cad-draw--d2"
                      pathLength={1}
                    />
                    <circle cx="90" cy="56" r="2.2" className="cad-node" />
                  </g>
                </svg>
                {activeIndex === 0 ? (
                  <div className="cad-badge">
                    <span>{CLUSTER_BADGES[0].label}</span>
                  </div>
                ) : null}
              </button>

              {/* Dashed 1px connector 1 -> 2 */}
              <div
                className={`cad-connector ${activeIndex >= 1 ? "is-passed" : ""}`}
                aria-hidden="true"
              />

              {/* Cluster 02: Dual Interlocking Isometric Planes + Vector Arrows */}
              <button
                type="button"
                className={`cad-cluster ${activeIndex === 1 ? "is-active" : ""}`}
                onClick={() => onSelectChapter(1)}
                aria-pressed={activeIndex === 1}
                aria-label={`${t("chapters.c1.idx")} - ${t("chapters.c1.title")}`}
              >
                <div className="cad-glow" />
                <svg
                  className="cad-svg"
                  viewBox="0 0 180 128"
                  fill="none"
                  aria-hidden="true"
                >
                  {/* Lower plane */}
                  <g className="cad-layer cad-layer--c2-bot">
                    <path
                      d="M90 56 L148 85 L90 114 L32 85 Z"
                      className="cad-stroke cad-fill-plane"
                    />
                    <path
                      d="M62 85 L90 71 L118 85"
                      className="cad-stroke cad-draw"
                      pathLength={1}
                    />
                  </g>
                  {/* Vertical directional sync vectors */}
                  <g className="cad-layer cad-layer--c2-vec">
                    <path
                      d="M64 46 V74 M61 70 L64 74 L67 70"
                      className="cad-stroke cad-draw cad-draw--d1"
                      pathLength={1}
                    />
                    <path
                      d="M116 74 V46 M113 50 L116 46 L119 50"
                      className="cad-stroke cad-draw cad-draw--d1"
                      pathLength={1}
                    />
                  </g>
                  {/* Upper plane */}
                  <g className="cad-layer cad-layer--c2-top">
                    <path
                      d="M90 18 L148 47 L90 76 L32 47 Z"
                      className="cad-stroke cad-fill-plane"
                    />
                    <path
                      d="M66 47 L90 35 L114 47 L90 59 Z"
                      className="cad-stroke cad-draw cad-draw--d2"
                      pathLength={1}
                    />
                    <circle cx="90" cy="47" r="2.2" className="cad-node" />
                  </g>
                </svg>
                {activeIndex === 1 ? (
                  <div className="cad-badge">
                    <span>{CLUSTER_BADGES[1].label}</span>
                  </div>
                ) : null}
              </button>

              {/* Dashed 1px connector 2 -> 3 */}
              <div
                className={`cad-connector ${activeIndex >= 2 ? "is-passed" : ""}`}
                aria-hidden="true"
              />

              {/* Cluster 03: Multi-Tier Assembled Isometric Architecture */}
              <button
                type="button"
                className={`cad-cluster ${activeIndex === 2 ? "is-active" : ""}`}
                onClick={() => onSelectChapter(2)}
                aria-pressed={activeIndex === 2}
                aria-label={`${t("chapters.c2.idx")} - ${t("chapters.c2.title")}`}
              >
                <div className="cad-glow" />
                <svg
                  className="cad-svg"
                  viewBox="0 0 180 128"
                  fill="none"
                  aria-hidden="true"
                >
                  {/* Base slab (extruded) */}
                  <g className="cad-layer cad-layer--c3-base">
                    <path
                      d="M90 62 L148 91 L90 120 L32 91 Z"
                      className="cad-stroke cad-fill-plane"
                    />
                    <path
                      d="M32 91 V100 L90 129 L148 100 V91"
                      className="cad-stroke cad-draw"
                      pathLength={1}
                    />
                    <path d="M90 120 V129" className="cad-stroke" />
                  </g>
                  {/* Middle structural frame */}
                  <g className="cad-layer cad-layer--c3-mid">
                    <path
                      d="M90 42 L142 68 L90 94 L38 68 Z"
                      className="cad-stroke cad-fill-plane"
                    />
                    <path
                      d="M38 68 V75 L90 101 L142 75 V68"
                      className="cad-stroke cad-draw cad-draw--d1"
                      pathLength={1}
                    />
                    <path d="M90 94 V101" className="cad-stroke" />
                  </g>
                  {/* Top interlocking cap */}
                  <g className="cad-layer cad-layer--c3-top">
                    <path
                      d="M90 22 L134 44 L90 66 L46 44 Z"
                      className="cad-stroke cad-fill-plane cad-draw cad-draw--d2"
                      pathLength={1}
                    />
                    <path
                      d="M46 44 V50 L90 72 L134 50 V44"
                      className="cad-stroke"
                    />
                    <path d="M90 66 V72" className="cad-stroke" />
                    <circle cx="90" cy="44" r="2.6" className="cad-node cad-node--pass" />
                  </g>
                </svg>
                {activeIndex === 2 ? (
                  <div className="cad-badge">
                    <span className="cad-badge__dot" />
                    <span>{CLUSTER_BADGES[2].label}</span>
                  </div>
                ) : null}
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Content: Title Row + 3 Clear Editorial Cards */}
        <div className="band-content">
          <div className="band-head">
            <h2
              className="display-head band-title"
              data-split
              aria-label={t("title")}
            >
              <SplitWords text={t("title")} />
            </h2>
            <span className="mono-label band-counter">{formattedStep}</span>
          </div>

          <div className="chapters-grid">
            {CHAPTER_KEYS.map((key, idx) => {
              const isActive = idx === activeIndex;
              return (
                <div
                  key={key}
                  data-rev
                  style={{ "--d": `${40 + idx * 70}ms` } as React.CSSProperties}
                >
                  <article
                    role="button"
                    tabIndex={0}
                    aria-pressed={isActive}
                    onClick={() => onSelectChapter(idx)}
                    onKeyDown={(e) => handleCardKeyDown(e, idx)}
                    className={`chapter-card ${isActive ? "is-active" : ""}`}
                  >
                    <div className="chapter-card__head">
                      <span className="chapter-card__idx">
                        {t(`chapters.${key}.idx`)}
                      </span>
                      {isActive ? (
                        <span className="v-chip v-chip--active chapter-card__chip">
                          <span className="v-chip__dot" />
                          <span>ACTIVE</span>
                        </span>
                      ) : null}
                    </div>
                    <h3 className="chapter-card__title">
                      {t(`chapters.${key}.title`)}
                    </h3>
                    <p className="chapter-card__desc">{t(`chapters.${key}.desc`)}</p>
                  </article>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
