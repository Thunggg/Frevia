"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { http } from "@/lib/http";
import type { BannerAdminItemType } from "@shared/types";

export function ProjectHeroBanner() {
  const [banner, setBanner] = useState<BannerAdminItemType | null>(null);

  useEffect(() => {
    let cancelled = false;

    http
      .get<{ banners: BannerAdminItemType[] }>("/api/banners?position=HOME_HERO")
      .then((res) => {
        if (cancelled) return;
        const active = res.data?.banners?.[0] ?? null;
        if (active?.imageUrl) {
          setBanner(active);
        }
      })
      .catch(() => {
        // Fallback to project default banner image if API fails or empty
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const imageUrl = banner?.imageUrl || "/banner/image.png";
  const title = banner?.title || "Frevia - Freelancer Marketplace Platform";
  const linkUrl = banner?.linkUrl;

  const content = (
    <div className="relative h-36 w-full overflow-hidden rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] sm:h-52 md:h-60">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={imageUrl}
        alt={title}
        className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.01]"
      />
    </div>
  );

  if (linkUrl) {
    return (
      <Link
        href={linkUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="block"
      >
        {content}
      </Link>
    );
  }

  return content;
}

