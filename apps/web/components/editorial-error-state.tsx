"use client";

import Link from "next/link";
import { AlertTriangle, ArrowLeft, RotateCcw } from "@/components/icons";
import { Button } from "@repo/ui/components/shadcn/button";

type EditorialErrorStateProps = {
  title: string;
  description: string;
  retryLabel: string;
  onRetry: () => void;
  backHref?: string;
  backLabel?: string;
};

/** Shared architectural error state used across dashboard route error boundaries. */
export function EditorialErrorState({
  title,
  description,
  retryLabel,
  onRetry,
  backHref,
  backLabel,
}: EditorialErrorStateProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center p-6 sm:p-10 font-sans">
      <div className="relative w-full max-w-md border border-[#090a0c]/12 bg-[#ffffff] p-8 text-center dark:border-white/10 dark:bg-[#121416]">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-px -left-px size-2 border-t-2 border-l-2 border-[#e7000b] dark:border-[#ff6467]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-px -right-px size-2 border-t-2 border-r-2 border-[#e7000b] dark:border-[#ff6467]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-px -left-px size-2 border-b-2 border-l-2 border-[#e7000b] dark:border-[#ff6467]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-px -right-px size-2 border-b-2 border-r-2 border-[#e7000b] dark:border-[#ff6467]"
        />

        <div className="mx-auto mb-4 flex size-11 items-center justify-center border border-[#e7000b]/25 bg-[#e7000b]/8 text-[#e7000b] dark:border-[#ff6467]/30 dark:bg-[#ff6467]/12 dark:text-[#ff6467]">
          <AlertTriangle className="size-5" />
        </div>

        <h2 className="text-xl font-medium tracking-[-0.02em] text-[#090a0c] dark:text-[#f0f2f5]">
          {title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#686c72] dark:text-[#9a9fa5]">
          {description}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3 border-t border-[#090a0c]/10 pt-5 dark:border-white/10">
          {backHref && backLabel && (
            <Button
              asChild
              variant="outline"
              className="h-10 rounded-none border-[#090a0c]/15 bg-transparent px-5 text-xs font-medium text-[#090a0c] shadow-none hover:border-[#090a0c] hover:bg-[#f4f5f7] dark:border-white/15 dark:text-[#f0f2f5] dark:hover:border-white/40 dark:hover:bg-[#1a1d21]"
            >
              <Link href={backHref} className="gap-2">
                <ArrowLeft className="size-3.5" />
                {backLabel}
              </Link>
            </Button>
          )}
          <Button
            type="button"
            onClick={onRetry}
            className="h-10 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] px-5 text-xs font-medium text-[#fafafa] shadow-none transition-colors hover:border-[#0069d3] hover:bg-[#0069d3] dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
          >
            <RotateCcw className="mr-2 size-3.5" />
            {retryLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
