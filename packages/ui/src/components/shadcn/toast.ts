"use client";

import { toast } from "@repo/ui/components/shadcn/sonner";

const errorStyle = {
  "--normal-text": "light-dark(#b91c1c, #ff6467)",
  "--normal-border": "light-dark(rgba(231, 0, 11, 0.28), rgba(255, 100, 103, 0.28))",
} as React.CSSProperties;

const successStyle = {
  "--normal-text": "light-dark(#047857, #34d399)",
  "--normal-border": "light-dark(rgba(5, 150, 105, 0.28), rgba(52, 211, 153, 0.28))",
} as React.CSSProperties;

const warningStyle = {
  "--normal-text": "light-dark(#b45309, #fbbf24)",
  "--normal-border": "light-dark(rgba(217, 119, 6, 0.28), rgba(251, 191, 36, 0.28))",
} as React.CSSProperties;

export function toastError({
  message,
  className,
  duration,
}: {
  message: string;
  className?: string;
  duration?: number;
}) {
  return toast.error(message, {
    style: errorStyle,
    position: "top-right",
    className,
    duration: duration || 3000,
  });
}

export function toastWarning({
  message,
  className,
  duration,
}: {
  message: string;
  className?: string;
  duration?: number;
}) {
  return toast.warning(message, {
    style: warningStyle,
    position: "top-right",
    className,
    duration: duration || 4000,
  });
}

export function toastSuccess({
  message,
  className,
  duration,
}: {
  message: string;
  className?: string;
  duration?: number;
}) {
  return toast.success(message, {
    style: successStyle,
    position: "top-right",
    className,
    duration: duration || 3000,
  });
}
