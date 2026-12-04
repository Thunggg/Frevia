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
import type {
  RecommendationComponentsType,
  RecommendationExplanationType,
} from "@shared/types";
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
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto rounded-[28px] p-6 font-sans">
        <DialogHeader className="space-y-1">
          <DialogTitle className="text-lg sm:text-xl font-bold text-foreground">
            {t("matchDetailsTitle")}
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm text-muted-foreground line-clamp-1">
            {jobTitle}
          </DialogDescription>
        </DialogHeader>

        {/* Overall Score & Component Breakdown */}
        {components && (
          <div className="mt-4 rounded-2xl border border-border bg-accent/20 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-semibold text-foreground">
                {detailsDesc}
              </span>
              {scorePercent !== null && (
                <span className="inline-flex items-center rounded-full bg-[#D0E1F8]/40 dark:bg-[#0069D3]/20 border border-[#0069D3]/30 px-3 py-1 text-xs font-bold text-[#0069D3] dark:text-blue-300">
                  {t("matchScore", { score: scorePercent })}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 pt-1">
              <div className="rounded-xl bg-card p-2.5 border border-border/50 text-center">
                <p className="text-[11px] font-medium text-muted-foreground">
                  {t("skillsMatch")}
                </p>
                <p className="text-base font-bold text-foreground mt-0.5">
                  {Math.round(components.skills * 100)}%
                </p>
              </div>

              <div className="rounded-xl bg-card p-2.5 border border-border/50 text-center">
                <p className="text-[11px] font-medium text-muted-foreground">
                  {t("experienceMatch")}
                </p>
                <p className="text-base font-bold text-foreground mt-0.5">
                  {Math.round(components.experience * 100)}%
                </p>
              </div>

              <div className="rounded-xl bg-card p-2.5 border border-border/50 text-center">
                <p className="text-[11px] font-medium text-muted-foreground">
                  {t("budgetMatch")}
                </p>
                <p className="text-base font-bold text-foreground mt-0.5">
                  {Math.round(components.budget * 100)}%
                </p>
              </div>

              <div className="rounded-xl bg-card p-2.5 border border-border/50 text-center">
                <p className="text-[11px] font-medium text-muted-foreground">
                  {t("semanticMatch")}
                </p>
                <p className="text-base font-bold text-foreground mt-0.5">
                  {Math.round(components.semantic * 100)}%
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Detailed Explanation / Claims */}
        <div className="mt-4 space-y-4">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-10 gap-3 text-muted-foreground">
              <Loader2 className="size-6 animate-spin text-[#0069D3]" />
              <p className="text-xs">{loadingMessage}</p>
            </div>
          ) : explanation ? (
            <>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                {explanation.cacheHit ? (
                  <span className="inline-flex items-center rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2.5 py-0.5 font-medium">
                    Cache Hit • {explanation.durationMs}ms
                  </span>
                ) : explanation.ready ? (
                  <span className="inline-flex items-center rounded-full bg-primary/10 text-primary px-2.5 py-0.5 font-medium">
                    AI Generated ({explanation.model || "LLM"}) • {explanation.durationMs}ms
                  </span>
                ) : null}
              </div>

              {!explanation.ready && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
                  <AlertTriangle className="size-4 shrink-0 mt-0.5" />
                  <span>
                    {explanation.fallbackReason === "AI_FEATURE_DISABLED"
                      ? "Tính năng giải thích AI hiện đang tạm bảo trì bởi quản trị viên. Bảng điểm tương thích và đối chiếu kỹ năng vẫn hoạt động bình thường."
                      : "Dịch vụ AI giải thích hiện chưa khả dụng (chưa bật AI server hoặc Ollama). Bảng điểm tương thích và đối chiếu kỹ năng bên dưới vẫn hoạt động bình thường."}
                  </span>
                </div>
              )}

              {((explanation.matchedSkills && explanation.matchedSkills.length > 0) ||
                (explanation.missingSkills && explanation.missingSkills.length > 0)) && (
                <div className="rounded-2xl border border-border bg-card p-4 space-y-2.5">
                  {explanation.matchedSkills && explanation.matchedSkills.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        Kỹ năng khớp ({explanation.matchedSkills.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {explanation.matchedSkills.map((skill) => (
                          <span
                            key={`hit-${skill}`}
                            className="inline-flex items-center rounded-md bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
                          >
                            ✓ {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {explanation.missingSkills && explanation.missingSkills.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        Kỹ năng còn thiếu ({explanation.missingSkills.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {explanation.missingSkills.map((skill) => (
                          <span
                            key={`miss-${skill}`}
                            className="inline-flex items-center rounded-md bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300"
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
                <div className="rounded-2xl border border-[#0069D3]/25 bg-[#D0E1F8]/20 dark:bg-[#0069D3]/10 p-3.5 text-xs leading-relaxed">
                  <p className="font-semibold text-[#0069D3] dark:text-blue-300 mb-0.5">
                    {isCandidateMode ? "Gợi ý khi phỏng vấn / mời ứng viên" : "Gợi ý để tăng tỷ lệ trúng Proposal"}
                  </p>
                  <p className="text-foreground">{explanation.actionableTip}</p>
                </div>
              )}

              {explanation.summary && (
                <div className="rounded-2xl border border-border bg-card p-4">
                  <p className="text-xs font-semibold text-foreground mb-1">
                    {t("summaryTitle")}
                  </p>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                    {explanation.summary}
                  </p>
                </div>
              )}

              {explanation.claims && explanation.claims.length > 0 && (
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {t("matchedRequirements")}
                  </p>
                  <div className="space-y-2">
                    {explanation.claims.map((claim, idx) => (
                      <div
                        key={idx}
                        className={`rounded-xl border p-3 text-xs leading-relaxed transition-all ${
                          claim.verdict === "hit"
                            ? "border-[#0069D3]/25 bg-[#D0E1F8]/20 dark:bg-[#0069D3]/10"
                            : claim.verdict === "missing"
                              ? "border-amber-500/20 bg-amber-500/5 dark:bg-amber-950/20"
                              : "border-border bg-card"
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {claim.verdict === "hit" ? (
                            <CheckCircle2 className="size-4 shrink-0 text-[#0069D3] dark:text-blue-300 mt-0.5" />
                          ) : claim.verdict === "missing" ? (
                            <AlertTriangle className="size-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                          ) : (
                            <InfoIcon className="size-4 shrink-0 text-muted-foreground mt-0.5" />
                          )}
                          <div className="space-y-1">
                            <p className="font-medium text-foreground">
                              {claim.statement}
                            </p>
                            {claim.evidence && (
                              <p className="text-[11px] text-muted-foreground italic bg-background/50 rounded-md p-1.5 border border-border/40">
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
            <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
              {detailsDesc}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
