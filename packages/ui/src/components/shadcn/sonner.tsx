"use client";

import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "../icons";
import { useTheme } from "next-themes";
import { Toaster as Sonner, toast, type ToasterProps } from "sonner";

export { toast };

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      icons={{
        success: (
          <CircleCheckIcon className="size-4 text-[#059669] dark:text-[#34d399]" />
        ),
        info: (
          <InfoIcon className="size-4 text-[#0069d3] dark:text-[#388efa]" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4 text-amber-600 dark:text-amber-400" />
        ),
        error: (
          <OctagonXIcon className="size-4 text-[#e7000b] dark:text-[#ff6467]" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin text-[#0069d3] dark:text-[#388efa]" />
        ),
      }}
      toastOptions={{
        classNames: {
          toast:
            "rounded-none border border-[#090a0c]/14 bg-[#ffffff] px-4 py-3 text-[#090a0c] shadow-[0_12px_32px_-8px_rgba(9,10,12,0.12)] dark:border-white/12 dark:bg-[#121416] dark:text-[#f0f2f5] dark:shadow-[0_16px_36px_-8px_rgba(0,0,0,0.55)]",
          title:
            "text-[13px] font-semibold tracking-[-0.01em] text-[#090a0c] dark:text-[#f0f2f5]",
          description:
            "text-xs leading-relaxed text-[#686c72] dark:text-[#9a9fa5]",
          actionButton:
            "rounded-none bg-[#090a0c] text-[#fafafa] font-mono text-[11px] uppercase tracking-[0.06em] hover:bg-[#0069d3] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]",
          cancelButton:
            "rounded-none border border-[#090a0c]/15 bg-transparent text-[#090a0c] font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15 dark:text-[#f0f2f5]",
          closeButton:
            "rounded-none border border-[#090a0c]/15 bg-[#ffffff] text-[#686c72] hover:border-[#0069d3] hover:text-[#0069d3] dark:border-white/15 dark:bg-[#121416] dark:text-[#9a9fa5] dark:hover:border-[#388efa] dark:hover:text-[#388efa]",
        },
      }}
      style={
        {
          "--normal-bg": "light-dark(#ffffff, #121416)",
          "--normal-text": "light-dark(#090a0c, #f0f2f5)",
          "--normal-border":
            "light-dark(rgba(9, 10, 12, 0.14), rgba(255, 255, 255, 0.12))",
          "--border-radius": "0px",
        } as React.CSSProperties
      }
      {...props}
    />
  );
};

export { Toaster };
