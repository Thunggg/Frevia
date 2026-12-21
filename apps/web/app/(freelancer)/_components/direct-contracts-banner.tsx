"use client";

import Link from "next/link";
import { useState } from "react";
import { Pause, Play } from "@/components/icons";

export function DirectContractsBanner() {
  const [isPlaying, setIsPlaying] = useState(true);
  const [activeSlide, setActiveSlide] = useState(0);

  return (
    <div className="relative overflow-hidden rounded-none border border-[#090a0c]/20 bg-[#090a0c] p-6 font-sans text-[#fafafa] dark:border-white/15 dark:bg-[#121416] sm:p-8">
      <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
        {/* Left Text & CTA */}
        <div className="z-10 max-w-xl space-y-3">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#9a9fa5]">
            Direct Contracts
          </p>
          <h2 className="text-xl font-semibold leading-snug tracking-tight text-white sm:text-2xl lg:text-3xl">
            Maximize your earnings with a low 5% service fee when you bring new
            clients to Frevia.
          </h2>
          <div className="pt-2">
            <Link
              href="/freelancer/contracts"
              className="inline-flex items-center rounded-none border border-white bg-white px-5 py-2.5 font-mono text-xs font-medium uppercase tracking-[0.06em] text-[#090a0c] transition-colors hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white"
            >
              Create contract
            </Link>
          </div>
        </div>

        {/* Right Graphic / Contract Document Illustration */}
        <div className="relative flex shrink-0 items-center justify-center self-center md:self-auto">
          <div className="relative flex h-28 w-36 items-center justify-center sm:h-36 sm:w-44">
            {/* Phone Body */}
            <div className="flex h-28 w-16 -rotate-6 transform flex-col items-center justify-between rounded-none border border-white/15 bg-[#1a1d21] p-1.5 sm:h-32 sm:w-20">
              <div className="h-1 w-3 bg-[#686c72]" />
              <div className="my-1 flex w-full flex-1 items-center justify-center bg-[#090a0c]">
                <div className="flex h-6 w-6 items-center justify-center border border-emerald-500/40 bg-emerald-500/15">
                  <div className="h-2.5 w-2.5 bg-emerald-400" />
                </div>
              </div>
              <div className="h-2 w-2 border border-white/20" />
            </div>

            {/* Document Paper */}
            <div className="absolute -top-2 left-10 flex h-32 w-24 rotate-3 transform flex-col justify-between rounded-none border border-[#090a0c]/20 bg-[#f4f5f7] p-3 text-[#090a0c] sm:left-12 sm:h-36 sm:w-28">
              <div className="space-y-1.5 pt-1">
                <div className="h-1.5 w-8 bg-[#686c72]" />
                <div className="h-1 w-full bg-[#090a0c]/20" />
                <div className="h-1 w-4/5 bg-[#090a0c]/20" />
                <div className="h-1 w-3/4 bg-[#090a0c]/20" />
              </div>

              {/* Seal Stamp */}
              <div className="flex justify-end pr-1 pb-1">
                <div className="flex size-5 items-center justify-center bg-[#0069d3] text-[9px] font-bold text-white">
                  ★
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Carousel Dots / Progress at bottom center */}
      <div className="mt-6 flex items-center justify-center gap-2 border-t border-white/10 pt-3">
        <button
          type="button"
          onClick={() => setIsPlaying(!isPlaying)}
          className="mr-1 cursor-pointer text-[#9a9fa5] transition-colors hover:text-white"
          title={isPlaying ? "Pause carousel" : "Play carousel"}
        >
          {isPlaying ? (
            <Pause className="size-3" />
          ) : (
            <Play className="size-3" />
          )}
        </button>

        {[0, 1, 2, 3, 4].map((index) => (
          <button
            key={index}
            type="button"
            onClick={() => setActiveSlide(index)}
            className={`h-1 cursor-pointer rounded-none transition-all ${
              activeSlide === index
                ? "w-8 bg-white"
                : "w-5 bg-white/20 hover:bg-white/40"
            }`}
            aria-label={`Slide ${index + 1}`}
          />
        ))}
      </div>
    </div>
  );
}

