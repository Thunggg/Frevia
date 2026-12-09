"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { EditorialErrorState } from "@/components/editorial-error-state";

export default function SavedSearchDetailError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("savedSearches");

  useEffect(() => {
    console.error("Saved search detail error:", error);
  }, [error]);

  return (
    <EditorialErrorState
      title={t("errorTitle")}
      description={t("errorDescription")}
      retryLabel={t("retry")}
      onRetry={reset}
      backHref="/freelancer/saved-searches"
      backLabel={t("breadcrumb")}
    />
  );
}
