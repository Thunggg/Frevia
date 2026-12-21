"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { EditorialErrorState } from "@/components/editorial-error-state";

export default function JobAlertsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("jobAlerts");

  useEffect(() => {
    console.error("Job alerts page error:", error);
  }, [error]);

  return (
    <EditorialErrorState
      title={t("errorTitle")}
      description={t("errorDescription")}
      retryLabel={t("retry")}
      onRetry={reset}
    />
  );
}
