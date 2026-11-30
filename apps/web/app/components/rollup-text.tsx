"use client";

import { useEffect, useRef } from "react";

type RollupTextProps = {
  text: string;
  durationMs?: number;
  className?: string;
};

type ParsedNumeric = {
  prefix: string;
  target: number;
  decimals: number;
  suffix: string;
};

function parseFirstNumber(text: string): ParsedNumeric | null {
  const match = text.match(/^(.*?)(\d+(?:\.\d+)?)(.*)$/);
  if (!match) return null;
  const [, prefix = "", rawNum = "", suffix = ""] = match;
  const target = Number(rawNum);
  if (!Number.isFinite(target) || target <= 0) return null;
  const dotIdx = rawNum.indexOf(".");
  const decimals = dotIdx === -1 ? 0 : rawNum.length - dotIdx - 1;
  return { prefix, target, decimals, suffix };
}

export function RollupText({
  text,
  durationMs = 450,
  className,
}: RollupTextProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    el.textContent = text;
    if (hasAnimatedRef.current) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      hasAnimatedRef.current = true;
      return;
    }

    const parsed = parseFirstNumber(text);
    if (!parsed) return;

    let rafId = 0;

    const runRollup = () => {
      if (hasAnimatedRef.current) return;
      hasAnimatedRef.current = true;
      const startTime = performance.now();

      const step = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / durationMs);
        const eased = 1 - (1 - progress) ** 3;
        const current = parsed.target * eased;
        const formatted =
          parsed.decimals > 0
            ? current.toFixed(parsed.decimals)
            : String(Math.round(current));

        if (progress < 1) {
          el.textContent = `${parsed.prefix}${formatted}${parsed.suffix}`;
          rafId = window.requestAnimationFrame(step);
        } else {
          el.textContent = text;
        }
      };

      el.textContent = `${parsed.prefix}${parsed.decimals > 0 ? (0).toFixed(parsed.decimals) : "0"}${parsed.suffix}`;
      rafId = window.requestAnimationFrame(step);
    };

    const rect = el.getBoundingClientRect();
    const isAlreadyInView =
      rect.width > 0 &&
      rect.height > 0 &&
      rect.bottom > 0 &&
      rect.top < window.innerHeight &&
      rect.right > 0 &&
      rect.left < window.innerWidth;

    if (isAlreadyInView || typeof IntersectionObserver === "undefined") {
      runRollup();
      return () => {
        if (rafId) window.cancelAnimationFrame(rafId);
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            observer.disconnect();
            runRollup();
            break;
          }
        }
      },
      { threshold: 0.15 },
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [text, durationMs]);

  return (
    <span ref={ref} className={className ? `rollup-num ${className}` : "rollup-num"}>
      {text}
    </span>
  );
}
