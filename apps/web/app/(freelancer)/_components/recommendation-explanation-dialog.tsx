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

type ExplainStage =
  | "connecting"
  | "matching_skills"
  | "checking_cache"
  | "generating_llm"
  | "verifying_evidence"
  | "finalizing";

const STAGE_I18N: Record<ExplainStage, { key: string; fallback: string }> = {
  connecting: {
    key: "explainStageConnecting",
    fallback: "Connecting to AI analyzer...",
  },
  matching_skills: {
    key: "explainStageMatchingSkills",
    fallback: "Comparing required skills and profile...",
  },
  checking_cache: {
    key: "explainStageCheckingCache",
    fallback: "Checking saved analysis...",
  },
  generating_llm: {
    key: "explainStageGeneratingLlm",
    fallback: "AI is generating detailed summary & insights...",
  },
  verifying_evidence: {
    key: "explainStageVerifyingEvidence",
    fallback: "Verifying claims against profile & job details...",
  },
  finalizing: {
    key: "explainStageFinalizing",
    fallback: "Finalizing explanation...",
  },
};

function normalizeStreamPayload(
  raw: Record<string, unknown>,
): ExplanationWithMeta {
  const claimsRaw = Array.isArray(raw.claims) ? raw.claims : [];
  const toStringArray = (val: unknown): string[] =>
    Array.isArray(val) ? val.map((v) => String(v)).filter(Boolean) : [];

  return {
    ready: Boolean(raw.ready),
    summary: typeof raw.summary === "string" ? raw.summary : null,
    actionableTip:
      typeof raw.actionableTip === "string"
        ? raw.actionableTip
        : typeof raw.actionable_tip === "string"
          ? raw.actionable_tip
          : null,
    matchedSkills: toStringArray(raw.matchedSkills ?? raw.matched_skills),
    missingSkills: toStringArray(raw.missingSkills ?? raw.missing_skills),
    claims: claimsRaw.map((c) => {
      const item = (c ?? {}) as Record<string, unknown>;
      const verdict =
        item.verdict === "hit" ||
        item.verdict === "missing" ||
        item.verdict === "unknown"
          ? item.verdict
          : "unknown";
      const source =
        item.source === "job" || item.source === "cv" ? item.source : null;
      return {
        statement: typeof item.statement === "string" ? item.statement : "",
        verdict,
        evidence: typeof item.evidence === "string" ? item.evidence : null,
        source,
        confidence:
          typeof item.confidence === "number" ? item.confidence : null,
      };
    }),
    fallbackReason:
      typeof raw.fallbackReason === "string"
        ? raw.fallbackReason
        : typeof raw.fallback_reason === "string"
          ? raw.fallback_reason
          : null,
    model: typeof raw.model === "string" ? raw.model : "",
    durationMs: Number(raw.durationMs ?? raw.duration_ms ?? 0),
    cacheHit: Boolean(raw.cacheHit ?? raw.cache_hit),
  };
}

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

  const safeT = (key: string, fallback: string) =>
    t.has(key) ? t(key) : fallback;

  const { can } = useActionPermission();
  const canViewExplanation = can("GET", "/api/recommendations/:id/explanation");

  const [loading, setLoading] = useState(false);
  const [progressPct, setProgressPct] = useState(5);
  const [stage, setStage] = useState<ExplainStage>("connecting");
  const [earlyMatchedSkills, setEarlyMatchedSkills] = useState<string[]>([]);
  const [earlyMissingSkills, setEarlyMissingSkills] = useState<string[]>([]);
  const [streamingSummary, setStreamingSummary] = useState("");
  const [explanation, setExplanation] =
    useState<ExplanationWithMeta | null>(null);

  useEffect(() => {
    if (!open || !recommendationId || !canViewExplanation) {
      setExplanation(null);
      setLoading(false);
      setProgressPct(5);
      setStage("connecting");
      setEarlyMatchedSkills([]);
      setEarlyMissingSkills([]);
      setStreamingSummary("");
      return;
    }

    let cancelled = false;
    let finished = false;
    let source: EventSource | null = null;

    setLoading(true);
    setExplanation(null);
    setProgressPct(5);
    setStage("connecting");
    setEarlyMatchedSkills([]);
    setEarlyMissingSkills([]);
    setStreamingSummary("");

    const fallbackFetch = () => {
      if (cancelled || finished) return;
      recommendationApiRequest
        .getExplanation(recommendationId)
        .then((res) => {
          if (cancelled || finished) return;
          finished = true;
          setProgressPct(100);
          setExplanation(res.data);
          setLoading(false);
        })
        .catch(() => {
          if (cancelled || finished) return;
          finished = true;
          setExplanation(null);
          setLoading(false);
        });
    };

    try {
      source = new EventSource(
        `/api/backend/recommendations/${recommendationId}/explanation/stream`,
      );

      source.addEventListener("progress", (ev) => {
        if (cancelled || finished) return;
        try {
          const data = JSON.parse((ev as MessageEvent).data) as {
            stage?: string;
            progress?: number;
            matched_skills?: string[];
            missing_skills?: string[];
            matchedSkills?: string[];
            missingSkills?: string[];
          };
          if (typeof data.progress === "number") {
            const incoming = Math.min(99, Math.max(5, Math.round(data.progress)));
            setProgressPct((prev) => Math.max(prev, incoming));
          }
          if (data.stage && data.stage in STAGE_I18N) {
            setStage(data.stage as ExplainStage);
          }
          const matched = data.matchedSkills ?? data.matched_skills;
          const missing = data.missingSkills ?? data.missing_skills;
          if (Array.isArray(matched)) setEarlyMatchedSkills(matched);
          if (Array.isArray(missing)) setEarlyMissingSkills(missing);
        } catch {
          // ignore malformed progress event
        }
      });

      // Backwards-compatible support for legacy `status` event
      source.addEventListener("status", (ev) => {
        if (cancelled || finished) return;
        try {
          const data = JSON.parse((ev as MessageEvent).data) as {
            stage?: string;
          };
          if (data.stage === "checking_cache") {
            setStage("checking_cache");
            setProgressPct((prev) => Math.max(prev, 30));
          }
        } catch {
          // ignore
        }
      });

      source.addEventListener("token", (ev) => {
        if (cancelled || finished) return;
        try {
          const data = JSON.parse((ev as MessageEvent).data) as {
            text?: string;
          };
          if (typeof data.text === "string" && data.text) {
            setStage("finalizing");
            setProgressPct((prev) => Math.max(prev, 95));
            setStreamingSummary((prev) => prev + data.text);
          }
        } catch {
          // ignore
        }
      });

      source.addEventListener("done", (ev) => {
        if (cancelled || finished) return;
        finished = true;
        source?.close();
        try {
          const raw = JSON.parse((ev as MessageEvent).data) as Record<
            string,
            unknown
          >;
          const normalized = normalizeStreamPayload(raw);
          setProgressPct(100);
          setExplanation(normalized);
        } catch {
          setExplanation(null);
        } finally {
          setLoading(false);
        }
      });

      source.onerror = () => {
        source?.close();
        if (!finished && !cancelled) {
          fallbackFetch();
        }
      };
    } catch {
      fallbackFetch();
    }

    return () => {
      cancelled = true;
      source?.close();
    };
  }, [open, recommendationId, canViewExplanation]);

  const scorePercent =
    typeof matchScore === "number" ? Math.round(matchScore * 100) : null;

  const stageMeta = STAGE_I18N[stage] ?? STAGE_I18N.connecting;
  const stageText = safeT(stageMeta.key, stageMeta.fallback);

  const displayedMatchedSkills =
    explanation?.matchedSkills && explanation.matchedSkills.length > 0
      ? explanation.matchedSkills
      : earlyMatchedSkills;
  const displayedMissingSkills =
    explanation?.missingSkills && explanation.missingSkills.length > 0
      ? explanation.missingSkills
      : earlyMissingSkills;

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
          {loading && (
            <div className="rounded-2xl border border-border bg-card p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Loader2 className="size-4 shrink-0 animate-spin text-[#0069D3]" />
                  <span className="font-medium text-foreground truncate">
                    {stageText}
                  </span>
                </div>
                <span className="tabular-nums font-semibold text-muted-foreground shrink-0">
                  {progressPct}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-[#0069D3] transition-all duration-300 ease-out"
                  style={{ width: `${Math.min(100, Math.max(5, progressPct))}%` }}
                />
              </div>
            </div>
          )}

          {/* Matched / Missing Skills — renders immediately at 15% while LLM is running */}
          {(displayedMatchedSkills.length > 0 ||
            displayedMissingSkills.length > 0) && (
            <div className="rounded-2xl border border-border bg-card p-4 space-y-2.5">
              {displayedMatchedSkills.length > 0 && (
                <div className="space-y-1">
                  <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    {t("matchedSkillsTitle", {
                      count: displayedMatchedSkills.length,
                    })}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {displayedMatchedSkills.map((skill) => (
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
              {displayedMissingSkills.length > 0 && (
                <div className="space-y-1">
                  <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                    {t("missingSkillsTitle", {
                      count: displayedMissingSkills.length,
                    })}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {displayedMissingSkills.map((skill) => (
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

          {/* Progressive streamed summary while finalizing */}
          {loading && streamingSummary && (
            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="text-xs font-semibold text-foreground mb-1">
                {t("summaryTitle")}
              </p>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {streamingSummary}
              </p>
            </div>
          )}

          {!loading && explanation ? (
            <>
              {!explanation.ready && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
                  <AlertTriangle className="size-4 shrink-0 mt-0.5" />
                  <span>
                    {explanation.fallbackReason === "AI_FEATURE_DISABLED"
                      ? t("explanationMaintenance")
                      : t("explanationUnavailable")}
                  </span>
                </div>
              )}

              {explanation.actionableTip && (
                <div className="rounded-2xl border border-[#0069D3]/25 bg-[#D0E1F8]/20 dark:bg-[#0069D3]/10 p-3.5 text-xs leading-relaxed">
                  <p className="font-semibold text-[#0069D3] dark:text-blue-300 mb-0.5">
                    {isCandidateMode ? t("tipForClient") : t("tipForFreelancer")}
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
          ) : !loading ? (
            <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
              {detailsDesc}
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
