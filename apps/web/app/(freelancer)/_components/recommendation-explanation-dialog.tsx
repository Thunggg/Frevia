"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  AlertTriangle,
  CheckCircle2,
  InfoIcon,
  Loader2,
} from "@/components/icons";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/shadcn/dialog";
import type { RecommendationComponentsType } from "@shared/types";
import recommendationApiRequest, {
  type ExplanationWithMeta,
} from "@/apiRequests/recommendation";
import { useActionPermission } from "@/hooks/use-action-permission";

type RecommendationExplanationDialogProps = {
  recommendationId: number | null;
  jobTitle: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  components?: RecommendationComponentsType;
  matchScore?: number;
  variant?: "job" | "freelancer";
};

export function RecommendationExplanationDialog({
  recommendationId,
  jobTitle,
  open,
  onOpenChange,
  components,
  matchScore,
  variant = "job",
}: RecommendationExplanationDialogProps) {
  const t = useTranslations("recommendation");
  const isCandidateMode = variant === "freelancer";
  const detailsDesc = isCandidateMode
    ? t("candidateMatchDetailsDesc")
    : t("matchDetailsDesc");
  const evidenceLabel = isCandidateMode
    ? t("candidateEvidence")
    : t("evidence");
  const loadingMessage = isCandidateMode
    ? t("loadingCandidateExplanation")
    : t("loadingRecommendations");
  const { can } = useActionPermission();
  const canViewExplanation = can("GET", "/api/recommendations/:id/explanation");

  const [loading, setLoading] = useState(false);
  const [explanation, setExplanation] =
    useState<ExplanationWithMeta | null>(null);

  useEffect(() => {
    if (!open || !recommendationId || !canViewExplanation) {
      setExplanation(null);
      return;
    }

    let isMounted = true;
    setLoading(true);

    recommendationApiRequest
      .getExplanation(recommendationId)
      .then((res) => {
        if (isMounted) {
          setExplanation(res.data);
        }
      })
      .catch(() => {
        if (isMounted) {
          setExplanation(null);
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [open, recommendationId, canViewExplanation]);

  const scorePercent =
    typeof matchScore === "number" ? Math.round(matchScore * 100) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-6 font-sans shadow-2xl dark:border-white/12 dark:bg-[#121416]">
        <DialogHeader className="space-y-1 border-b border-[#090a0c]/10 pb-4 dark:border-white/10">
          <DialogTitle className="text-lg font-medium tracking-[-0.02em] text-[#090a0c] sm:text-xl dark:text-[#f0f2f5]">
            {t("matchDetailsTitle")}
          </DialogTitle>
          <DialogDescription className="line-clamp-1 text-xs text-[#686c72] sm:text-sm dark:text-[#9a9fa5]">
            {jobTitle}
          </DialogDescription>
        </DialogHeader>

        {/* Overall Score & Component Breakdown */}
        {components && (
          <div className="mt-4 space-y-3 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-4 dark:border-white/10 dark:bg-[#1a1d21]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#090a0c] sm:text-sm dark:text-[#f0f2f5]">
                {detailsDesc}
              </span>
              {scorePercent !== null && (
                <span className="inline-flex items-center rounded-none border border-[#0069d3]/30 bg-[#0069d3]/10 px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-[#0069d3] dark:border-[#388efa]/35 dark:bg-[#388efa]/15 dark:text-[#388efa]">
                  {t("matchScore", { score: scorePercent })}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
              <div className="rounded-none border border-[#090a0c]/10 bg-[#ffffff] p-2.5 text-center dark:border-white/10 dark:bg-[#121416]">
                <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                  {t("skillsMatch")}
                </p>
                <p className="mt-1 font-mono text-base font-semibold tabular-nums text-[#090a0c] dark:text-[#f0f2f5]">
                  {Math.round(components.skills * 100)}%
                </p>
              </div>

              <div className="rounded-none border border-[#090a0c]/10 bg-[#ffffff] p-2.5 text-center dark:border-white/10 dark:bg-[#121416]">
                <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                  {t("experienceMatch")}
                </p>
                <p className="mt-1 font-mono text-base font-semibold tabular-nums text-[#090a0c] dark:text-[#f0f2f5]">
                  {Math.round(components.experience * 100)}%
                </p>
              </div>

              <div className="rounded-none border border-[#090a0c]/10 bg-[#ffffff] p-2.5 text-center dark:border-white/10 dark:bg-[#121416]">
                <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                  {t("budgetMatch")}
                </p>
                <p className="mt-1 font-mono text-base font-semibold tabular-nums text-[#090a0c] dark:text-[#f0f2f5]">
                  {Math.round(components.budget * 100)}%
                </p>
              </div>

              <div className="rounded-none border border-[#090a0c]/10 bg-[#ffffff] p-2.5 text-center dark:border-white/10 dark:bg-[#121416]">
                <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                  {t("semanticMatch")}
                </p>
                <p className="mt-1 font-mono text-base font-semibold tabular-nums text-[#090a0c] dark:text-[#f0f2f5]">
                  {Math.round(components.semantic * 100)}%
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Detailed Explanation / Claims */}
        <div className="mt-4 space-y-4">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-[#686c72] dark:text-[#9a9fa5]">
              <Loader2 className="size-6 animate-spin text-[#0069d3] dark:text-[#388efa]" />
              <p className="text-xs">{loadingMessage}</p>
            </div>
          ) : explanation ? (
            <>
              {!explanation.ready && (
                <div className="flex items-start gap-2 rounded-none border border-amber-600/30 bg-amber-600/10 p-3 text-xs text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <span>
                    {explanation.fallbackReason === "AI_FEATURE_DISABLED"
                      ? t("explanationMaintenance")
                      : t("explanationUnavailable")}
                  </span>
                </div>
              )}

              {((explanation.matchedSkills && explanation.matchedSkills.length > 0) ||
                (explanation.missingSkills && explanation.missingSkills.length > 0)) && (
                <div className="space-y-3 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-4 dark:border-white/10 dark:bg-[#1a1d21]">
                  {explanation.matchedSkills && explanation.matchedSkills.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#059669] dark:text-[#34d399]">
                        {t("matchedSkillsTitle", {
                          count: explanation.matchedSkills.length,
                        })}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {explanation.matchedSkills.map((skill) => (
                          <span
                            key={`hit-${skill}`}
                            className="inline-flex items-center rounded-none border border-[#059669]/25 bg-[#059669]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-[#059669] dark:border-[#34d399]/30 dark:bg-[#34d399]/10 dark:text-[#34d399]"
                          >
                            ✓ {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {explanation.missingSkills && explanation.missingSkills.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-amber-700 dark:text-amber-300">
                        {t("missingSkillsTitle", {
                          count: explanation.missingSkills.length,
                        })}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {explanation.missingSkills.map((skill) => (
                          <span
                            key={`miss-${skill}`}
                            className="inline-flex items-center rounded-none border border-amber-600/25 bg-amber-600/10 px-2 py-0.5 font-mono text-[11px] font-medium text-amber-700 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300"
                          >
                            • {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {explanation.actionableTip && (
                <div className="rounded-none border border-[#0069d3]/25 bg-[#0069d3]/8 p-3.5 text-xs leading-relaxed dark:border-[#388efa]/30 dark:bg-[#388efa]/10">
                  <p className="mb-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#0069d3] dark:text-[#388efa]">
                    {isCandidateMode ? t("tipForClient") : t("tipForFreelancer")}
                  </p>
                  <p className="text-[#090a0c] dark:text-[#f0f2f5]">
                    {explanation.actionableTip}
                  </p>
                </div>
              )}

              {explanation.summary && (
                <div className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-4 dark:border-white/10 dark:bg-[#1a1d21]">
                  <p className="mb-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                    {t("summaryTitle")}
                  </p>
                  <p className="text-xs leading-relaxed text-[#4b5563] sm:text-sm dark:text-[#e4e4e7]">
                    {explanation.summary}
                  </p>
                </div>
              )}

              {explanation.claims && explanation.claims.length > 0 && (
                <div className="space-y-2.5">
                  <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#686c72] dark:text-[#9a9fa5]">
                    {t("matchedRequirements")}
                  </p>
                  <div className="space-y-2">
                    {explanation.claims.map((claim, idx) => (
                      <div
                        key={idx}
                        className={`rounded-none border p-3 text-xs leading-relaxed transition-colors ${
                          claim.verdict === "hit"
                            ? "border-[#0069d3]/25 bg-[#0069d3]/6 dark:border-[#388efa]/30 dark:bg-[#388efa]/10"
                            : claim.verdict === "missing"
                              ? "border-amber-600/25 bg-amber-600/6 dark:border-amber-400/25 dark:bg-amber-400/8"
                              : "border-[#090a0c]/12 bg-[#ffffff] dark:border-white/10 dark:bg-[#1a1d21]"
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {claim.verdict === "hit" ? (
                            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#0069d3] dark:text-[#388efa]" />
                          ) : claim.verdict === "missing" ? (
                            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                          ) : (
                            <InfoIcon className="mt-0.5 size-4 shrink-0 text-[#686c72] dark:text-[#9a9fa5]" />
                          )}
                          <div className="space-y-1">
                            <p className="font-medium text-[#090a0c] dark:text-[#f0f2f5]">
                              {claim.statement}
                            </p>
                            {claim.evidence && (
                              <p className="rounded-none border border-[#090a0c]/10 bg-[#ffffff]/80 p-1.5 text-[11px] italic text-[#686c72] dark:border-white/10 dark:bg-[#090a0c]/50 dark:text-[#9a9fa5]">
                                <span className="font-semibold not-italic">
                                  {evidenceLabel}{" "}
                                </span>
                                &ldquo;{claim.evidence}&rdquo;
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-none border border-dashed border-[#090a0c]/15 p-6 text-center text-xs text-[#686c72] dark:border-white/15 dark:text-[#9a9fa5]">
              {detailsDesc}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
