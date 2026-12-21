"use client";

import { useTranslations } from "next-intl";
import { EditorialErrorState } from "@/components/editorial-error-state";

export default function BookmarksError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("bookmarks");
  const tCommon = useTranslations("common");

  return (
    <EditorialErrorState
      title={t("loadFailedTitle", { defaultValue: "Couldn't load saved jobs" })}
      description={t("loadFailedDesc", {
        defaultValue:
          "An error occurred while loading your bookmarked jobs. Please try again.",
      })}
      retryLabel={tCommon("tryAgain", { defaultValue: "Try again" })}
      onRetry={reset}
    />
  );
}
