"use client";

import { useTheme } from "next-themes";
import { useEffect, useRef } from "react";

type BandContourCanvasProps = {
  stageRef: React.RefObject<HTMLElement | null>;
  prefersReduced: boolean;
};

/**
 * Stage 5 canvas rendering 22 sine+harmonic contour lines drifting over time,
 * highlighting every 5th line in Frevia accent blue and reacting live to theme switches.
 */
export function BandContourCanvas({
  stageRef,
  prefersReduced,
}: BandContourCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { resolvedTheme } = useTheme();
  const tokensRef = useRef<{ accent: string; contour: string }>({
    accent: "#0069d3",
    contour: "rgba(9, 10, 12, 0.14)",
  });

  const syncTokens = () => {
    const cs = getComputedStyle(document.documentElement);
    tokensRef.current = {
      accent: cs.getPropertyValue("--lp-accent").trim() || (resolvedTheme === "dark" ? "#388efa" : "#0069d3"),
      contour:
        cs.getPropertyValue("--lp-canvas-contour").trim() ||
        (resolvedTheme === "dark" ? "rgba(240, 242, 245, 0.14)" : "rgba(9, 10, 12, 0.14)"),
    };
  };

  useEffect(() => {
    syncTokens();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    if (width && height) {
      drawContours(ctx, width, height, performance.now(), tokensRef.current);
    }
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const stageEl = stageRef.current;
    if (!canvas || !stageEl) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let visible = false;
    let rafId = 0;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      width = canvas.clientWidth || window.innerWidth;
      height = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const loop = (now: number) => {
      if (!visible || prefersReduced) {
        rafId = 0;
        return;
      }
      drawContours(ctx, width, height, now, tokensRef.current);
      rafId = requestAnimationFrame(loop);
    };

    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                if (entry.target === stageEl) {
                  visible = entry.isIntersecting;
                  if (visible && !prefersReduced && !rafId) {
                    rafId = requestAnimationFrame(loop);
                  }
                }
              }
            },
            { threshold: 0.01 },
          )
        : null;
    observer?.observe(stageEl);

    syncTokens();
    resize();
    drawContours(ctx, width, height, 1400, tokensRef.current);

    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        syncTokens();
        resize();
        drawContours(ctx, width, height, prefersReduced ? 1400 : performance.now(), tokensRef.current);
      }, 120);
    };
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      observer?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageRef, prefersReduced]);

  return <canvas ref={canvasRef} className="band-canvas" aria-hidden="true" />;
}

function drawContours(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  now: number,
  tokens: { accent: string; contour: string },
) {
  if (!width || !height) return;
  ctx.clearRect(0, 0, width, height);

  const count = 22;
  const t = now * 0.00045;
  const stepX = Math.max(12, Math.floor(width / 72));
  const topPad = height * 0.08;
  const spanY = height * 0.56;

  for (let i = 0; i < count; i++) {
    const isAccent = (i + 1) % 5 === 0;
    const baseY = topPad + (i / (count - 1)) * spanY;
    const phase = i * 0.34;
    const amp1 = 10 + (i % 4) * 3.5;
    const amp2 = 5 + (i % 3) * 2.5;

    ctx.beginPath();
    ctx.strokeStyle = isAccent ? tokens.accent : tokens.contour;
    ctx.lineWidth = isAccent ? 1.35 : 1;
    ctx.globalAlpha = isAccent ? 0.58 : 1;

    for (let x = 0; x <= width + stepX; x += stepX) {
      const nx = x / width;
      const y =
        baseY +
        Math.sin(nx * Math.PI * 3.2 + t + phase) * amp1 +
        Math.sin(nx * Math.PI * 1.4 - t * 0.55 + phase * 0.7) * amp2;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
