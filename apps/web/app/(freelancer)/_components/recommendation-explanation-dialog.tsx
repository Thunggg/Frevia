"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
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

type InflightExplainSnapshot = {
  stage: ExplainStage;
  progressPct: number;
  matchedSkills: string[];
  missingSkills: string[];
  updatedAt: number;
};

const INFLIGHT_SNAPSHOT_TTL_MS = 3 * 60 * 1000;
const EXPLAIN_STORAGE_KEY = "frevia_explain_cache_v2";
const EXPLAIN_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const EXPLAIN_CACHE_MAX_ENTRIES = 25;

type StoredExplainEntry = {
  data: ExplanationWithMeta;
  savedAt: number;
  scoreKey: string;
};

const inflightExplainSnapshots = new Map<string, InflightExplainSnapshot>();
const completedExplainCache = new Map<string, StoredExplainEntry>();

function makeExplainCacheKey(id: number, locale: "en" | "vi"): string {
  return `${id}:${locale}`;
}

function readCompletedExplainCache(
  id: number,
  locale: "en" | "vi",
  scoreKey: string,
): ExplanationWithMeta | null {
  const cacheKey = makeExplainCacheKey(id, locale);
  const now = Date.now();
  const mem = completedExplainCache.get(cacheKey);
  if (mem) {
    if (now - mem.savedAt <= EXPLAIN_CACHE_TTL_MS && mem.scoreKey === scoreKey) {
      return mem.data;
    }
    completedExplainCache.delete(cacheKey);
  }
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(EXPLAIN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, StoredExplainEntry>;
    const entry = parsed?.[cacheKey];
    if (
      !entry ||
      !entry.data?.ready ||
      now - Number(entry.savedAt || 0) > EXPLAIN_CACHE_TTL_MS ||
      entry.scoreKey !== scoreKey
    ) {
      return null;
    }
    completedExplainCache.set(cacheKey, entry);
    return entry.data;
  } catch {
    return null;
  }
}

function writeCompletedExplainCache(
  id: number,
  locale: "en" | "vi",
  scoreKey: string,
  data: ExplanationWithMeta,
): void {
  if (!data?.ready) return;
  const cacheKey = makeExplainCacheKey(id, locale);
  const entry: StoredExplainEntry = {
    data,
    savedAt: Date.now(),
    scoreKey,
  };
  completedExplainCache.set(cacheKey, entry);
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(EXPLAIN_STORAGE_KEY);
    const parsed: Record<string, StoredExplainEntry> = raw ? JSON.parse(raw) : {};
    const now = Date.now();
    parsed[cacheKey] = entry;

    // Prune expired and enforce max LRU entries
    const validEntries = Object.entries(parsed)
      .filter(
        ([, v]) =>
          v &&
          v.data?.ready &&
          now - Number(v.savedAt || 0) <= EXPLAIN_CACHE_TTL_MS,
      )
      .sort((a, b) => Number(b[1].savedAt || 0) - Number(a[1].savedAt || 0))
      .slice(0, EXPLAIN_CACHE_MAX_ENTRIES);

    window.localStorage.setItem(
      EXPLAIN_STORAGE_KEY,
      JSON.stringify(Object.fromEntries(validEntries)),
    );
  } catch {
    // Ignore storage quota or private mode errors
  }
}

function readInflightSnapshot(
  id: number,
  locale: "en" | "vi",
): InflightExplainSnapshot | null {
  const cacheKey = makeExplainCacheKey(id, locale);
  const snap = inflightExplainSnapshots.get(cacheKey);
  if (!snap) return null;
  if (Date.now() - snap.updatedAt > INFLIGHT_SNAPSHOT_TTL_MS) {
    inflightExplainSnapshots.delete(cacheKey);
    return null;
  }
  return snap;
}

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
  const rawLocale = useLocale();
  const explainLocale: "en" | "vi" = rawLocale.toLowerCase().startsWith("en")
    ? "en"
    : "vi";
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
  const [showProgressBar, setShowProgressBar] = useState(false);
  const [progressPct, setProgressPct] = useState(5);
  const [stage, setStage] = useState<ExplainStage>("connecting");
  const [earlyMatchedSkills, setEarlyMatchedSkills] = useState<string[]>([]);
  const [earlyMissingSkills, setEarlyMissingSkills] = useState<string[]>([]);
  const [streamingSummary, setStreamingSummary] = useState("");
  const [explanation, setExplanation] =
    useState<ExplanationWithMeta | null>(null);

  const scoreCacheKey =
    typeof matchScore === "number" ? String(Math.round(matchScore * 1000)) : "";

  useEffect(() => {
    if (!open || !recommendationId || !canViewExplanation) {
      setLoading(false);
      setShowProgressBar(false);
      setStreamingSummary("");
      return;
    }

    // If this explanation already finished (in memory or persisted across browser
    // restarts in localStorage), render immediately with zero loading state.
    const cachedReady = readCompletedExplainCache(
      recommendationId,
      explainLocale,
      scoreCacheKey,
    );
    if (cachedReady) {
      setExplanation(cachedReady);
      setProgressPct(100);
      setStage("finalizing");
      setEarlyMatchedSkills(cachedReady.matchedSkills ?? []);
      setEarlyMissingSkills(cachedReady.missingSkills ?? []);
      setStreamingSummary("");
      setShowProgressBar(false);
      setLoading(false);
      return;
    }

    let cancelled = false;
    let finished = false;
    let source: EventSource | null = null;
    const inflightKey = makeExplainCacheKey(recommendationId, explainLocale);

    // Resume from last known live progress if user closed & reopened while still running.
    const prevSnap = readInflightSnapshot(recommendationId, explainLocale);
    let latestStage: ExplainStage = prevSnap?.stage ?? "connecting";
    let latestPct = prevSnap?.progressPct ?? 5;
    let latestMatched = prevSnap?.matchedSkills ?? [];
    let latestMissing = prevSnap?.missingSkills ?? [];

    const saveSnapshot = () => {
      inflightExplainSnapshots.set(inflightKey, {
        stage: latestStage,
        progressPct: latestPct,
        matchedSkills: latestMatched,
        missingSkills: latestMissing,
        updatedAt: Date.now(),
      });
    };

    setLoading(true);
    // Keep the progress bar hidden until the server confirms live AI generation is
    // running (or we have an active in-flight snapshot), so PostgreSQL cache hits
    // never flash "Connecting to AI analyzer... 5%".
    setShowProgressBar(Boolean(prevSnap && prevSnap.progressPct >= 15));
    setExplanation(null);
    setProgressPct(latestPct);
    setStage(latestStage);
    setEarlyMatchedSkills(latestMatched);
    setEarlyMissingSkills(latestMissing);
    setStreamingSummary("");

    const fallbackFetch = () => {
      if (cancelled || finished) return;
      recommendationApiRequest
        .getExplanation(recommendationId, explainLocale)
        .then((res) => {
          if (cancelled || finished) return;
          finished = true;
          inflightExplainSnapshots.delete(inflightKey);
          if (res.data?.ready) {
            writeCompletedExplainCache(
              recommendationId,
              explainLocale,
              scoreCacheKey,
              res.data,
            );
          }
          setProgressPct(100);
          setExplanation(res.data);
          setShowProgressBar(false);
          setLoading(false);
        })
        .catch(() => {
          if (cancelled || finished) return;
          finished = true;
          inflightExplainSnapshots.delete(inflightKey);
          setExplanation(null);
          setShowProgressBar(false);
          setLoading(false);
        });
    };

    try {
      source = new EventSource(
        `/api/backend/recommendations/${recommendationId}/explanation/stream?locale=${explainLocale}`,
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
          setShowProgressBar(true);
          if (typeof data.progress === "number") {
            const incoming = Math.min(99, Math.max(5, Math.round(data.progress)));
            if (incoming >= latestPct) {
              latestPct = incoming;
              setProgressPct(latestPct);
              if (data.stage && data.stage in STAGE_I18N) {
                latestStage = data.stage as ExplainStage;
                setStage(latestStage);
              }
            }
          } else if (data.stage && data.stage in STAGE_I18N) {
            latestStage = data.stage as ExplainStage;
            setStage(latestStage);
          }
          const matched = data.matchedSkills ?? data.matched_skills;
          const missing = data.missingSkills ?? data.missing_skills;
          if (Array.isArray(matched) && matched.length > 0) {
            latestMatched = matched;
            setEarlyMatchedSkills(matched);
          }
          if (Array.isArray(missing) && missing.length > 0) {
            latestMissing = missing;
            setEarlyMissingSkills(missing);
          }
          saveSnapshot();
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
            setShowProgressBar(true);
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
            setShowProgressBar(true);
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
        inflightExplainSnapshots.delete(inflightKey);
        try {
          const raw = JSON.parse((ev as MessageEvent).data) as Record<
            string,
            unknown
          >;
          const normalized = normalizeStreamPayload(raw);
          if (normalized.ready) {
            writeCompletedExplainCache(
              recommendationId,
              explainLocale,
              scoreCacheKey,
              normalized,
            );
          }
          setProgressPct(100);
          setExplanation(normalized);
        } catch {
          setExplanation(null);
        } finally {
          setShowProgressBar(false);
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
  }, [open, recommendationId, canViewExplanation, scoreCacheKey, explainLocale]);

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
          {loading && showProgressBar && (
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

          {loading && !showProgressBar && (
            <div className="rounded-2xl border border-border bg-card p-4 space-y-2.5 animate-pulse">
              <div className="h-3.5 w-1/3 rounded-md bg-muted" />
              <div className="h-3 w-full rounded-md bg-muted/70" />
              <div className="h-3 w-4/5 rounded-md bg-muted/70" />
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
