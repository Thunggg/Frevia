"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import type { JobCategoryBrowseItemType } from "@shared/types";
import {
  ArrowUpRight,
  Briefcase,
  Cloud,
  Code2,
  Cpu,
  Layers,
  Megaphone,
  Palette,
  PenTool,
  Smartphone,
  Video,
} from "lucide-react";
import { BackToTop } from "./back-to-top";
import { HomeBandStage } from "./home-band-stage";
import { HomeBentoRail } from "./home-bento-rail";
import { HomeJourneyStage } from "./home-journey-stage";
import { RollupText } from "./rollup-text";
import { SplitWords } from "./split-words";
import "./home-landing.css";

type HomeViewProps = {
  categories?: JobCategoryBrowseItemType[];
};

function clamp(val: number, min: number, max: number): number {
  return val < min ? min : val > max ? max : val;
}

function getCategoryIcon(slug: string, name: string) {
  const s = `${slug} ${name}`.toLowerCase();
  if (
    s.includes("web") ||
    s.includes("frontend") ||
    s.includes("fontend") ||
    s.includes("backend") ||
    s.includes("fullstack") ||
    s.includes("dev") ||
    s.includes("lap-trinh")
  ) {
    return Code2;
  }
  if (
    s.includes("mobile") ||
    s.includes("ios") ||
    s.includes("android") ||
    s.includes("app") ||
    s.includes("di-dong")
  ) {
    return Smartphone;
  }
  if (
    s.includes("design") ||
    s.includes("ui") ||
    s.includes("ux") ||
    s.includes("thiet-ke") ||
    s.includes("do-hoa") ||
    s.includes("graphic")
  ) {
    return Palette;
  }
  if (
    s.includes("marketing") ||
    s.includes("seo") ||
    s.includes("ads") ||
    s.includes("quang-cao") ||
    s.includes("truyen-thong")
  ) {
    return Megaphone;
  }
  if (
    s.includes("ai") ||
    s.includes("data") ||
    s.includes("du-lieu") ||
    s.includes("tri-tue") ||
    s.includes("machine")
  ) {
    return Cpu;
  }
  if (
    s.includes("content") ||
    s.includes("writing") ||
    s.includes("dich-thuat") ||
    s.includes("viet-lach") ||
    s.includes("noi-dung")
  ) {
    return PenTool;
  }
  if (
    s.includes("video") ||
    s.includes("media") ||
    s.includes("animation") ||
    s.includes("am-thanh") ||
    s.includes("motion")
  ) {
    return Video;
  }
  if (
    s.includes("cloud") ||
    s.includes("devops") ||
    s.includes("ha-tang") ||
    s.includes("system")
  ) {
    return Cloud;
  }
  return Layers;
}

const PRICING_PLANS = [
  { key: "p0", featured: false },
  { key: "p1", featured: true },
] as const;
const PRINCIPLE_KEYS = ["p0", "p1", "p2"] as const;
const HERO_RETICLE_CORNERS = ["tl", "tr", "bl", "br"] as const;
const SECTION_NAV_ITEMS = [
  { id: "stageHero", key: "hero", isStage: true },
  { id: "stageManifesto", key: "manifesto", isStage: true },
  { id: "tim-freelancer", key: "features", isStage: true },
  { id: "cach-hoat-dong", key: "journey", isStage: true },
  { id: "tim-viec", key: "workflow", isStage: true },
  { id: "danh-muc", key: "categories", isStage: false },
  { id: "phi-dich-vu", key: "fees", isStage: false },
  { id: "cau-hoi", key: "faq", isStage: false },
] as const;

function stageProgress(stageEl: HTMLElement | null): number {
  if (!stageEl) return 0;
  const sticky = stageEl.querySelector<HTMLElement>(".stage-sticky");
  if (!sticky) return 0;
  const denom = stageEl.offsetHeight - sticky.offsetHeight;
  if (denom <= 0) return 0;
  return clamp(-stageEl.getBoundingClientRect().top / denom, 0, 1);
}

function scrollStageToProgress(
  stageEl: HTMLElement | null,
  targetProgress: number,
  prefersReduced: boolean,
): boolean {
  if (!stageEl) return false;
  const sticky = stageEl.querySelector<HTMLElement>(".stage-sticky");
  if (!sticky) return false;
  const denom = stageEl.offsetHeight - sticky.offsetHeight;
  if (denom <= 0) return false;
  const targetTop =
    window.scrollY +
    stageEl.getBoundingClientRect().top +
    denom * clamp(targetProgress, 0, 1);
  window.scrollTo({
    top: targetTop,
    behavior: prefersReduced ? "auto" : "smooth",
  });
  return true;
}

export function HomeView({ categories = [] }: HomeViewProps) {
  const tCategories = useTranslations("home.categories");
  const tFaqs = useTranslations("home.faqs");
  const tLanding = useTranslations("home.landing");

  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageHeroRef = useRef<HTMLElement | null>(null);
  const stageManifestoRef = useRef<HTMLElement | null>(null);
  const stageRailRef = useRef<HTMLElement | null>(null);
  const railStickyRef = useRef<HTMLDivElement | null>(null);
  const railTrackRef = useRef<HTMLDivElement | null>(null);
  const stageJourneyRef = useRef<HTMLElement | null>(null);
  const stageBandRef = useRef<HTMLElement | null>(null);

  const [isReady, setIsReady] = useState(false);
  const [prefersReduced, setPrefersReduced] = useState(false);
  const [heroInert, setHeroInert] = useState(false);
  const [railIndex, setRailIndex] = useState(0);
  const [journeyPhase, setJourneyPhase] = useState(0);
  const [chapterIndex, setChapterIndex] = useState(0);
  const [activeSectionId, setActiveSectionId] = useState<string>("stageHero");
  const [openFaqIndices, setOpenFaqIndices] = useState<number[]>([0]);

  const railIndexRef = useRef(0);
  const journeyPhaseRef = useRef(0);
  const chapterIndexRef = useRef(0);
  const activeSectionRef = useRef<string>("stageHero");
  const heroInertRef = useRef(false);
  const reducedInitializedRef = useRef(false);

  const top8Categories = [...categories]
    .sort((a, b) => b.jobCount - a.jobCount)
    .slice(0, 8);
  const totalOpenJobs = categories.reduce(
    (sum, category) => sum + (category.jobCount ?? 0),
    0,
  );

  const handleSelectRailCard = (index: number) => {
    const next = clamp(index, 0, 5);
    railIndexRef.current = next;
    setRailIndex(next);
    const didScroll = scrollStageToProgress(
      stageRailRef.current,
      0.04 + (next / 5) * 0.88,
      prefersReduced,
    );
    if (!didScroll) {
      const cards = railTrackRef.current?.querySelectorAll<HTMLElement>(".bento-card");
      cards?.[next]?.scrollIntoView({
        behavior: "auto",
        block: "nearest",
        inline: "nearest",
      });
    }
  };

  const handleSelectJourneyPhase = (phaseIdx: number) => {
    const next = clamp(phaseIdx, 0, 3);
    journeyPhaseRef.current = next;
    setJourneyPhase(next);
    scrollStageToProgress(
      stageJourneyRef.current,
      (next + 0.6) / 4,
      prefersReduced,
    );
  };

  const handleSelectChapter = (chapterIdx: number) => {
    const next = clamp(chapterIdx, 0, 2);
    chapterIndexRef.current = next;
    setChapterIndex(next);
    scrollStageToProgress(
      stageBandRef.current,
      (next + 0.5) / 3,
      prefersReduced,
    );
  };

  const handleSelectSection = (sectionId: string, isStage: boolean) => {
    const behavior = prefersReduced ? "auto" : "smooth";
    if (sectionId === "stageHero") {
      window.scrollTo({ top: 0, behavior });
      return;
    }
    const target = document.getElementById(sectionId);
    if (!target) return;
    const headerEl = containerRef.current?.querySelector<HTMLElement>("header");
    const headerOffset = isStage ? -2 : (headerEl?.offsetHeight ?? 61);
    const targetTop = Math.max(
      0,
      window.scrollY + target.getBoundingClientRect().top - headerOffset,
    );
    window.scrollTo({ top: targetTop, behavior });
  };

  const faqItems = [
    { q: tFaqs("q1"), a: tFaqs("a1") },
    { q: tFaqs("q2"), a: tFaqs("a2") },
    { q: tFaqs("q3"), a: tFaqs("a3") },
    { q: tFaqs("q4"), a: tFaqs("a4") },
    { q: tFaqs("q5"), a: tFaqs("a5") },
    { q: tFaqs("q6"), a: tFaqs("a6") },
  ];

  const toggleFaqItem = (idx: number) => {
    setOpenFaqIndices((prev) =>
      prev.includes(idx) ? prev.filter((item) => item !== idx) : [...prev, idx],
    );
  };

  useEffect(() => {
    setIsReady(true);

    const container = containerRef.current;
    if (!container) return;

    const reducedMedia = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduced = reducedMedia.matches;
    setPrefersReduced(reduced);

    // Reveal observer + viewport sweep so elements never stay stuck hidden
    const pendingReveal = new Set<Element>(
      container.querySelectorAll("[data-split], [data-rev], [data-section-rev]"),
    );

    const revealElement = (el: Element) => {
      el.classList.add("is-in");
      pendingReveal.delete(el);
      if (el.hasAttribute("data-section-rev")) {
        el.querySelectorAll("[data-rev], [data-split]").forEach((child) => {
          child.classList.add("is-in");
          pendingReveal.delete(child);
        });
      }
    };

    const sweepVisibleReveals = () => {
      if (pendingReveal.size === 0) return;
      const limitY = window.innerHeight + 24;
      pendingReveal.forEach((el) => {
        if (el.getBoundingClientRect().top < limitY) {
          revealElement(el);
        }
      });
    };

    const revObserver =
      !reduced && typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries, obs) => {
              for (const entry of entries) {
                if (entry.isIntersecting) {
                  revealElement(entry.target);
                  obs.unobserve(entry.target);
                }
              }
            },
            { threshold: 0.01, rootMargin: "0px 0px -40px 0px" },
          )
        : null;

    if (reduced || !revObserver) {
      pendingReveal.forEach(revealElement);
    } else {
      pendingReveal.forEach((el) => revObserver.observe(el));
    }

    const measureHeaderHeight = () => {
      const headerEl = container.querySelector<HTMLElement>("header");
      if (headerEl) {
        container.style.setProperty("--lp-header-h", `${headerEl.offsetHeight}px`);
      }
    };

    const measureRailOverflow = () => {
      const track = railTrackRef.current;
      const sticky = railStickyRef.current;
      if (!track || !sticky) return;
      const overflow = Math.max(0, track.scrollWidth - sticky.clientWidth);
      container.style.setProperty("--rail-overflow", `${overflow}px`);
    };

    const sectionEls = SECTION_NAV_ITEMS.map(({ id }) => ({
      id,
      el: document.getElementById(id),
    }));

    const updateActiveSection = () => {
      const triggerY = window.innerHeight * 0.42;
      let currentId: string = SECTION_NAV_ITEMS[0].id;
      for (const { id, el } of sectionEls) {
        if (el && el.getBoundingClientRect().top <= triggerY) {
          currentId = id;
        }
      }
      if (
        window.scrollY + window.innerHeight >=
        document.documentElement.scrollHeight - 40
      ) {
        currentId = SECTION_NAV_ITEMS.at(-1)?.id ?? currentId;
      }
      if (currentId !== activeSectionRef.current) {
        activeSectionRef.current = currentId;
        setActiveSectionId(currentId);
      }
    };

    const updateScroll = () => {
      sweepVisibleReveals();
      updateActiveSection();

      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      const scrollProgress = clamp(window.scrollY / maxScroll, 0, 1);
      container.style.setProperty("--scroll-progress", scrollProgress.toFixed(4));

      if (reduced) {
        if (!reducedInitializedRef.current) {
          reducedInitializedRef.current = true;
          if (journeyPhaseRef.current !== 3) {
            journeyPhaseRef.current = 3;
            setJourneyPhase(3);
          }
          if (chapterIndexRef.current !== 2) {
            chapterIndexRef.current = 2;
            setChapterIndex(2);
          }
        }
        if (heroInertRef.current) {
          heroInertRef.current = false;
          setHeroInert(false);
        }
        container.style.setProperty("--hero-y", "0px");
        container.style.setProperty("--hero-alpha", "1");
        container.style.setProperty("--hero-img-scale", "1");
        container.style.setProperty("--hero-reticle-offset", "0px");
        container.style.setProperty("--wipe", "100%");
        container.style.setProperty("--manifesto-scale", "1");
        container.style.setProperty("--rail-progress", "0");
        container.style.setProperty("--card-alpha", "1");
        container.style.setProperty("--card-y", "0px");
        container.style.setProperty("--card-scale", "1");
        container.style.setProperty("--card-meter", "1");
        container.style.setProperty("--copy-x", "0px");
        return;
      }

      reducedInitializedRef.current = false;

      // Stage 1: Hero
      const pHero = stageProgress(stageHeroRef.current);
      const heroT = clamp((pHero - 0.04) / 0.84, 0, 1);
      const heroY = (-42 * heroT).toFixed(2);
      const heroAlpha = clamp(1 - heroT * 1.12, 0, 1);
      const heroImgScale = (1 + 0.06 * (1 - heroT)).toFixed(4);
      const reticleOffset = (8 * heroT).toFixed(2);

      container.style.setProperty("--hero-y", `${heroY}px`);
      container.style.setProperty("--hero-alpha", heroAlpha.toFixed(4));
      container.style.setProperty("--hero-img-scale", heroImgScale);
      container.style.setProperty("--hero-reticle-offset", `${reticleOffset}px`);
      const nextInert = heroAlpha < 0.05;
      if (nextInert !== heroInertRef.current) {
        heroInertRef.current = nextInert;
        setHeroInert(nextInert);
      }

      // Stage 2: Manifesto clip-wipe
      const pMan = stageProgress(stageManifestoRef.current);
      const wipePct = (clamp(pMan / 0.88, 0, 1) * 100).toFixed(2);
      const manScale = (1 + 0.04 * pMan).toFixed(4);
      container.style.setProperty("--wipe", `${wipePct}%`);
      container.style.setProperty("--manifesto-scale", manScale);

      // Stage 3: Horizontal Bento Rail
      const pRailRaw = stageProgress(stageRailRef.current);
      const pRail = clamp((pRailRaw - 0.04) / 0.88, 0, 1);
      container.style.setProperty("--rail-progress", pRail.toFixed(5));
      const nextRailIdx = Math.min(5, Math.floor(pRail * 6));
      if (nextRailIdx !== railIndexRef.current) {
        railIndexRef.current = nextRailIdx;
        setRailIndex(nextRailIdx);
      }

      // Stage 4: Project Journey
      const stageJourney = stageJourneyRef.current;
      if (stageJourney) {
        const jRect = stageJourney.getBoundingClientRect();
        const approach = clamp(
          (window.innerHeight - jRect.top) / Math.max(1, window.innerHeight * 0.72),
          0,
          1,
        );
        const pJour = stageProgress(stageJourney);

        container.style.setProperty("--card-alpha", (0.28 + 0.72 * approach).toFixed(4));
        container.style.setProperty("--card-y", `${(32 * (1 - approach)).toFixed(2)}px`);
        container.style.setProperty("--card-scale", (0.9 + 0.1 * approach).toFixed(4));
        container.style.setProperty("--copy-x", `${(10 * (0.5 - pJour)).toFixed(2)}px`);

        const nextPhase = Math.min(3, Math.floor(pJour * 4));
        const meter = clamp((pJour - 0.25) / 0.22, 0, 1);

        container.style.setProperty("--card-meter", meter.toFixed(4));
        if (nextPhase !== journeyPhaseRef.current) {
          journeyPhaseRef.current = nextPhase;
          setJourneyPhase(nextPhase);
        }
      }

      // Stage 5: Isometric Assembly Band
      const pBand = stageProgress(stageBandRef.current);
      const nextChapter = Math.min(2, Math.floor(pBand * 3));
      if (nextChapter !== chapterIndexRef.current) {
        chapterIndexRef.current = nextChapter;
        setChapterIndex(nextChapter);
      }
    };

    let scrollRaf = 0;
    const onScroll = () => {
      if (scrollRaf) return;
      scrollRaf = window.requestAnimationFrame(() => {
        scrollRaf = 0;
        updateScroll();
      });
    };

    measureHeaderHeight();
    measureRailOverflow();
    updateScroll();
    const initialRaf = window.requestAnimationFrame(() => {
      measureHeaderHeight();
      sweepVisibleReveals();
      measureRailOverflow();
    });

    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        measureHeaderHeight();
        measureRailOverflow();
        updateScroll();
      });
    }

    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        measureHeaderHeight();
        measureRailOverflow();
        updateScroll();
      }, 120);
    };

    const onReducedChange = (e: MediaQueryListEvent) => {
      reduced = e.matches;
      setPrefersReduced(e.matches);
      if (e.matches) {
        pendingReveal.forEach(revealElement);
      }
      updateScroll();
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    reducedMedia.addEventListener("change", onReducedChange);

    return () => {
      window.cancelAnimationFrame(initialRaf);
      if (scrollRaf) window.cancelAnimationFrame(scrollRaf);
      window.clearTimeout(resizeTimer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      reducedMedia.removeEventListener("change", onReducedChange);
      revObserver?.disconnect();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={`frevia-landing flex min-h-dvh flex-col ${isReady ? "is-ready" : ""}`}
    >
      <Header role="GUEST" variant="landing" />

      <main id="dau-trang" className="flex-1">
        {/* ── Stage 1: Split-Screen Hero (45% / 55%) ── */}
        <section
          ref={stageHeroRef}
          className="stage stage-hero"
          id="stageHero"
          aria-label={tLanding("hero.headline")}
        >
          <div className="stage-sticky">
            <div className={`hero-split ${heroInert ? "is-inert" : ""}`}>
              <div className="hero-left">
                <div className="hero-scroll-block">
                  <h1
                    className="hero-split-title hero-headline-gap"
                    data-split
                    aria-label={tLanding("hero.headline")}
                  >
                    <SplitWords text={tLanding("hero.headline")} />
                  </h1>
                  <p
                    className="hero-sub"
                    data-rev
                    style={{ "--d": "70ms" } as React.CSSProperties}
                  >
                    {tLanding("hero.subtext")}
                  </p>

                  <div
                    className="hero-cta-row"
                    data-rev
                    style={{ "--d": "120ms" } as React.CSSProperties}
                  >
                    <Link href="/job" className="hero-cta-btn">
                      <span>{tLanding("hero.findWorkCta")}</span>
                      <ArrowUpRight className="hero-cta-arrow size-4" aria-hidden="true" />
                    </Link>

                    <Link href="/register?role=client" className="hero-cta-secondary">
                      {tLanding("hero.postJobCta")}
                    </Link>
                  </div>
                </div>

                <div className="hero-bottom-meta">
                  {totalOpenJobs > 0 ? (
                    <span className="hero-live-badge">
                      <span className="hero-live-dot" aria-hidden="true" />
                      <span className="mono-label hero-live-count">
                        <RollupText
                          text={tLanding("hero.openJobsLive", { count: totalOpenJobs })}
                        />
                      </span>
                    </span>
                  ) : null}
                  <span className="mono-label">{tLanding("hero.bottomLine")}</span>
                </div>
              </div>

              <div className="hero-right">
                <div className="hero-media-frame">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/hero-light.webp"
                    alt=""
                    loading="eager"
                    decoding="sync"
                    className="hero-bg-img hero-bg-img-light"
                  />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/hero-dark.webp"
                    alt=""
                    loading="eager"
                    decoding="sync"
                    className="hero-bg-img hero-bg-img-dark"
                  />
                  {HERO_RETICLE_CORNERS.map((corner) => (
                    <span
                      key={corner}
                      aria-hidden="true"
                      className={`hero-reticle hero-reticle--${corner}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Stage 2: Clip-Wipe Manifesto ── */}
        <section
          ref={stageManifestoRef}
          className="stage stage-manifesto"
          id="stageManifesto"
          aria-label={tLanding("manifesto.text")}
        >
          <div className="stage-sticky manifesto-sticky">
            <div className="manifesto-scroll-wrap" data-rev>
              <p
                className="manifesto-text manifesto-base"
                aria-label={tLanding("manifesto.text")}
              >
                <SplitWords text={tLanding("manifesto.text")} />
              </p>
              <p className="manifesto-text manifesto-fill" aria-hidden="true">
                <SplitWords text={tLanding("manifesto.text")} setAriaLabel={false} />
              </p>
            </div>
          </div>
        </section>

        {/* ── Stage 3: Horizontal Bento Rail (6 Cards) ── */}
        <HomeBentoRail
          stageRef={stageRailRef}
          stickyRef={railStickyRef}
          trackRef={railTrackRef}
          railIndex={railIndex}
          categories={categories}
          onSelectCard={handleSelectRailCard}
        />

        {/* ── Stage 4: Project Journey Timeline ── */}
        <HomeJourneyStage
          stageRef={stageJourneyRef}
          phase={journeyPhase}
          onSelectPhase={handleSelectJourneyPhase}
        />

        {/* ── Stage 5: Isometric CAD Exploded Assembly & 3 Chapters ── */}
        <HomeBandStage
          stageRef={stageBandRef}
          activeIndex={chapterIndex}
          prefersReduced={prefersReduced}
          onSelectChapter={handleSelectChapter}
        />

        {/* ── Top 8 Job Categories (from Database) ── */}
        <section
          className="section-wrap"
          id="danh-muc"
          aria-label={tCategories("title")}
          data-section-rev
        >
          <div className="section-head">
            <div>
              <span className="mono-label">{tCategories("badge")}</span>
              <h2
                className="display-head section-title mt-2"
                data-split
                aria-label={tCategories("title")}
              >
                <SplitWords text={tCategories("title")} />
              </h2>
            </div>

            <Link href="/job" className="section-action-link" data-rev style={{ "--d": "60ms" } as React.CSSProperties}>
              <span>{tCategories("viewAll")}</span>
              <ArrowUpRight className="size-4" />
            </Link>
          </div>

          {top8Categories.length === 0 ? (
            <div className="categories-empty" data-rev>
              <Briefcase className="size-8" />
              <p className="text-sm font-medium">{tCategories("empty")}</p>
            </div>
          ) : (
            <div className="categories-grid">
              {top8Categories.map((category, index) => {
                const Icon = getCategoryIcon(category.slug, category.name);
                const hasJobs = category.jobCount > 0;
                return (
                  <Link
                    key={category.id}
                    href={`/job?category=${category.slug}`}
                    className={`category-cell ${hasJobs ? "" : "category-cell--empty"}`}
                    data-rev
                    style={{ "--d": `${Math.min(index * 55, 440)}ms` } as React.CSSProperties}
                  >
                    <div className="category-cell__top">
                      <div className="min-w-0 flex-1">
                        <h3 className="category-cell__name">{category.name}</h3>
                        {category.description ? (
                          <p className="category-cell__desc">{category.description}</p>
                        ) : null}
                      </div>
                      <span className="category-cell__icon" aria-hidden="true">
                        <Icon className="size-4.5" />
                      </span>
                    </div>

                    <div className="category-cell__foot">
                      <span
                        className={`mono-label category-cell__count ${
                          hasJobs ? "category-cell__count--active" : ""
                        }`}
                      >
                        {hasJobs ? (
                          <span className="category-cell__live-dot" aria-hidden="true" />
                        ) : null}
                        <RollupText
                          text={tCategories("jobsCount", { count: category.jobCount })}
                        />
                      </span>
                      <ArrowUpRight className="category-cell__arrow size-3.5" />
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* ── Pricing Table ── */}
        <section
          className="section-wrap"
          id="phi-dich-vu"
          aria-label={tLanding("pricing.title")}
          data-section-rev
        >
          <div className="section-head">
            <h2
              className="display-head section-title"
              data-split
              aria-label={tLanding("pricing.title")}
            >
              <SplitWords text={tLanding("pricing.title")} />
            </h2>
            <span className="mono-label" data-rev style={{ "--d": "60ms" } as React.CSSProperties}>
              {tLanding("pricing.badge")}
            </span>
          </div>

          <table className="pricing-table">
            <thead>
              <tr>
                <th scope="col">{tLanding("pricing.columns.plan")}</th>
                <th scope="col">{tLanding("pricing.columns.forWho")}</th>
                <th scope="col">{tLanding("pricing.columns.fee")}</th>
                <th scope="col">{tLanding("pricing.columns.price")}</th>
                <th scope="col" className="pricing-action-col">
                  {tLanding("pricing.columns.action")}
                </th>
              </tr>
            </thead>
            <tbody>
              {PRICING_PLANS.map(({ key, featured }, index) => (
                <tr
                  key={key}
                  className={featured ? "pricing-row--featured" : undefined}
                  data-rev
                  style={{ "--d": `${40 + index * 70}ms` } as React.CSSProperties}
                >
                  <td data-label={tLanding("pricing.columns.plan")}>
                    <span className="pricing-plan-cell">
                      <span>{tLanding(`pricing.rows.${key}.plan`)}</span>
                      {featured ? (
                        <span className="v-chip v-chip--active">
                          <span className="v-chip__dot" />
                          {tLanding("pricing.popularChip")}
                        </span>
                      ) : null}
                    </span>
                  </td>
                  <td data-label={tLanding("pricing.columns.forWho")} className="is-muted">
                    {tLanding(`pricing.rows.${key}.forWho`)}
                  </td>
                  <td data-label={tLanding("pricing.columns.fee")}>
                    <RollupText text={tLanding(`pricing.rows.${key}.fee`)} />
                  </td>
                  <td data-label={tLanding("pricing.columns.price")}>
                    {tLanding(`pricing.rows.${key}.price`)}
                  </td>
                  <td
                    data-label={tLanding("pricing.columns.action")}
                    className="pricing-action-cell"
                  >
                    <Link href="/register" className="pricing-action-btn">
                      <span>{tLanding("pricing.cta")}</span>
                      <ArrowUpRight className="pricing-action-arrow size-3.5" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <p
            className="mono-label section-caption"
            data-rev
            style={{ "--d": "200ms" } as React.CSSProperties}
          >
            {tLanding("pricing.caption")}
          </p>
        </section>

        {/* ── FAQ Section (2 Columns, Native Details/Summary, i18n q1..q6) ── */}
        <section
          className="section-wrap"
          id="cau-hoi"
          aria-label={tLanding("faq.title")}
          data-section-rev
        >
          <div className="faq-layout">
            <div className="faq-aside">
              <span className="mono-label" data-rev style={{ "--d": "0ms" } as React.CSSProperties}>
                {tLanding("faq.eyebrow")}
              </span>
              <h2
                className="display-head section-title"
                data-split
                aria-label={tLanding("faq.title")}
              >
                <SplitWords text={tLanding("faq.title")} />
              </h2>
              <p className="faq-intro" data-rev style={{ "--d": "60ms" } as React.CSSProperties}>
                {tLanding("faq.intro")}
              </p>

              <div className="faq-card" data-rev style={{ "--d": "120ms" } as React.CSSProperties}>
                <span className="mono-label">{tLanding("faq.principlesTitle")}</span>
                <ul className="faq-principles">
                  {PRINCIPLE_KEYS.map((key) => (
                    <li key={key}>{tLanding(`faq.principles.${key}`)}</li>
                  ))}
                </ul>
                <a
                  href="#phi-dich-vu"
                  className="btn-primary-themed"
                  style={{ width: "100%" }}
                >
                  <span>{tLanding("faq.cta")}</span>
                  <ArrowUpRight className="size-3.5" />
                </a>
              </div>
            </div>

            <div className="faq-list">
              {faqItems.map((item, idx) => {
                const isOpen = openFaqIndices.includes(idx);
                const triggerId = `faq-trigger-${idx}`;
                const panelId = `faq-panel-${idx}`;

                return (
                  <div
                    className="faq-item"
                    key={triggerId}
                    data-open={isOpen ? "true" : "false"}
                  >
                    <button
                      type="button"
                      id={triggerId}
                      className="faq-summary"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => toggleFaqItem(idx)}
                    >
                      <span className="faq-question">{item.q}</span>
                      <span className="faq-icon" aria-hidden="true">
                        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                          <path d="M7 2V12M2 7H12" stroke="currentColor" strokeWidth="1.5" />
                        </svg>
                      </span>
                    </button>
                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={triggerId}
                      aria-hidden={!isOpen}
                      className="faq-panel"
                    >
                      <div className="faq-panel__inner">
                        <p className="faq-body">{item.a}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <Footer variant="landing" />
      <nav
        className="section-index-rail"
        aria-label={tLanding("sectionNav.ariaLabel")}
      >
        {SECTION_NAV_ITEMS.map(({ id, key, isStage }) => {
          const isActive = activeSectionId === id;
          return (
            <button
              key={id}
              type="button"
              className="section-index-item"
              data-active={isActive ? "true" : "false"}
              aria-label={tLanding(`sectionNav.${key}`)}
              aria-current={isActive ? "true" : undefined}
              onClick={() => handleSelectSection(id, isStage)}
            >
              <span className="section-index-label">
                {tLanding(`sectionNav.${key}`)}
              </span>
              <span className="section-index-tick" aria-hidden="true" />
            </button>
          );
        })}
      </nav>
      <BackToTop variant="landing" />
    </div>
  );
}
