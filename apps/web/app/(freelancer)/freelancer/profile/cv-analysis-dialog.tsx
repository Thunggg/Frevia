"use client";

import { profileApiRequest } from "@/apiRequests/profile";
import { useActionPermission } from "@/hooks/use-action-permission";
import { ApiFail } from "@/lib/http";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@repo/ui/components/shadcn/alert-dialog";
import { Button } from "@repo/ui/components/shadcn/button";
import { Checkbox } from "@repo/ui/components/shadcn/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/shadcn/dialog";
import { Input } from "@repo/ui/components/shadcn/input";
import { Textarea } from "@repo/ui/components/shadcn/textarea";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import {
  type CvAnalysisConfirmType,
  type CvAnalysisDraftType,
} from "@shared/types";
import { useTranslations } from "next-intl";
import {
  AlertTriangle,
  Check,
  Loader2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

type SkillOption = {
  id: number;
  name: string;
};

type SkillRow = {
  selected: boolean;
  name: string;
  proficiencyLevel: number;
  confidence: number | null;
  evidence: string | null;
  inCatalog: boolean;
};

type ExperienceRow = {
  selected: boolean;
  title: string;
  company: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  description: string;
  confidence: number | null;
};

type EducationRow = {
  selected: boolean;
  degree: string;
  school: string;
  startYear: string;
  endYear: string;
  description: string;
  confidence: number | null;
};

type ProjectRow = {
  selected: boolean;
  name: string;
  technologies: string;
  description: string;
  confidence: number | null;
};

type Props = {
  profileId: number;
  draft: CvAnalysisDraftType;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirmed: (percent: number) => void;
  onDiscarded?: () => void;
};

function messageFrom(error: unknown, fallback: string) {
  if (error instanceof ApiFail) {
    return error.response.error.details?.[0]?.message ?? error.message;
  }
  return fallback;
}

export function CvAnalysisDialog({
  profileId,
  draft,
  open,
  onOpenChange,
  onConfirmed,
  onDiscarded,
}: Props) {
  const t = useTranslations("cvAnalysis");
  const tCommon = useTranslations("common");

  const { can } = useActionPermission();
  const canConfirm = can(
    "POST",
    "/api/profiles/:id/cv/analysis/:analysisId/confirm",
  );
  const canDiscard = can(
    "POST",
    "/api/profiles/:id/cv/analysis/:analysisId/discard",
  );
  const canSuggestSkills = can("GET", "/api/profiles/skills/suggestions");

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [pendingAction, setPendingAction] = useState<"confirm" | "discard" | null>(
    null,
  );

  const [summarySelected, setSummarySelected] = useState(false);
  const [summaryText, setSummaryText] = useState("");
  const [skills, setSkills] = useState<SkillRow[]>([]);
  const [activeSkillIdx, setActiveSkillIdx] = useState<number | null>(null);
  const [skillOptions, setSkillOptions] = useState<SkillOption[]>([]);
  const [loadingSkillOptions, setLoadingSkillOptions] = useState(false);
  const skillComboContainerRef = useRef<HTMLDivElement>(null);
  const [experience, setExperience] = useState<ExperienceRow[]>([]);
  const [education, setEducation] = useState<EducationRow[]>([]);
  const [projects, setProjects] = useState<ProjectRow[]>([]);

  const getProficiencyLabel = (level: number) => {
    if (level >= 8) return t("proficiencyExpert");
    if (level >= 4) return t("proficiencyIntermediate");
    return t("proficiencyBeginner");
  };

  useEffect(() => {
    if (!open) {
      setActiveSkillIdx(null);
      setSkillOptions([]);
      return;
    }

    const initialSummary = draft.payload.summary?.trim() ?? "";
    setSummaryText(initialSummary);
    setSummarySelected(Boolean(initialSummary));

    setSkills(
      draft.payload.skills.map((s) => {
        const inCatalog = s.inCatalog !== false;
        return {
          selected: inCatalog && (s.confidence === null || s.confidence >= 0.5),
          name: s.name,
          proficiencyLevel: s.proficiencyLevel ?? 5,
          confidence: s.confidence,
          evidence: s.evidence,
          inCatalog,
        };
      }),
    );
    setExperience(
      draft.payload.experience.map((e) => ({
        selected: e.confidence === null || e.confidence >= 0.5,
        title: e.title ?? "",
        company: e.company ?? "",
        startDate: e.startDate ?? "",
        endDate: e.endDate ?? "",
        isCurrent: e.isCurrent,
        description: e.description ?? "",
        confidence: e.confidence,
      })),
    );
    setEducation(
      draft.payload.education.map((ed) => ({
        selected: ed.confidence === null || ed.confidence >= 0.5,
        degree: ed.degree ?? "",
        school: ed.school ?? "",
        startYear: ed.startYear?.toString() ?? "",
        endYear: ed.endYear?.toString() ?? "",
        description: ed.description ?? "",
        confidence: ed.confidence,
      })),
    );
    setProjects(
      draft.payload.projects.map((p) => ({
        selected:
          Boolean(p.name?.trim()) &&
          (p.confidence === null || p.confidence >= 0.5),
        name: p.name ?? "",
        technologies: (p.technologies || []).join(", "),
        description: p.description ?? "",
        confidence: p.confidence,
      })),
    );
  }, [open, draft]);

  const activeSkillQuery =
    activeSkillIdx !== null ? (skills[activeSkillIdx]?.name ?? "") : "";

  useEffect(() => {
    if (!open || activeSkillIdx === null || !canSuggestSkills) return;
    let ignore = false;
    setLoadingSkillOptions(true);
    const timeout = setTimeout(async () => {
      try {
        const res = await profileApiRequest.searchSkillSuggestions(
          activeSkillQuery.trim(),
        );
        if (!ignore && res.success) {
          setSkillOptions(res.data);
        }
      } catch {
        if (!ignore) setSkillOptions([]);
      } finally {
        if (!ignore) setLoadingSkillOptions(false);
      }
    }, activeSkillQuery.trim() ? 200 : 0);

    return () => {
      ignore = true;
      clearTimeout(timeout);
    };
  }, [open, activeSkillIdx, activeSkillQuery, canSuggestSkills]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (!skillComboContainerRef.current?.contains(e.target as Node)) {
        setActiveSkillIdx(null);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const hasWarnings = draft.meta.warnings.length > 0 || draft.meta.ocrUsed;
  const hasOcrNote =
    draft.meta.ocrUsed ||
    draft.meta.source === "PDF_OCR" ||
    draft.meta.warnings.some((w) =>
      w.toLowerCase().includes("ocr"),
    );

  const parseEducationYear = (
    raw: string,
  ): { valid: boolean; value: number | null } => {
    const trimmed = raw.trim();
    if (!trimmed) return { valid: true, value: null };
    if (!/^\d{4}$/.test(trimmed)) return { valid: false, value: null };
    const parsed = Number(trimmed);
    if (!Number.isInteger(parsed) || parsed < 1950 || parsed > 2100) {
      return { valid: false, value: null };
    }
    return { valid: true, value: parsed };
  };

  const handleConfirm = async () => {
    if (!canConfirm) return;
    const hasInvalidCatalogSkill = skills.some(
      (s) => s.selected && s.name.trim() && !s.inCatalog,
    );
    if (hasInvalidCatalogSkill) {
      setConfirmOpen(false);
      toastError({ message: t("selectCatalogSkillsWarning") });
      return;
    }

    const hasUnnamedSelectedProject = projects.some(
      (p) => p.selected && !p.name.trim(),
    );
    if (hasUnnamedSelectedProject) {
      setConfirmOpen(false);
      toastError({ message: t("projectNameRequired") });
      return;
    }

    const parsedEducation: NonNullable<CvAnalysisConfirmType["education"]> = [];
    for (const ed of education) {
      if (!ed.selected) continue;
      const hasContent = Boolean(
        ed.degree.trim() ||
          ed.school.trim() ||
          ed.startYear.trim() ||
          ed.endYear.trim() ||
          ed.description.trim(),
      );
      if (!hasContent) continue;

      const start = parseEducationYear(ed.startYear);
      const end = parseEducationYear(ed.endYear);
      if (!start.valid || !end.valid) {
        setConfirmOpen(false);
        toastError({ message: t("invalidEducationYear") });
        return;
      }
      if (
        start.value !== null &&
        end.value !== null &&
        start.value > end.value
      ) {
        setConfirmOpen(false);
        toastError({ message: t("educationYearOrderError") });
        return;
      }
      parsedEducation.push({
        degree: ed.degree.trim().slice(0, 150) || null,
        school: ed.school.trim().slice(0, 150) || null,
        startYear: start.value,
        endYear: end.value,
        description: ed.description.trim().slice(0, 1000) || null,
      });
    }

    const payload: CvAnalysisConfirmType = {
      summary:
        summarySelected && summaryText.trim()
          ? summaryText.trim().slice(0, 1500)
          : null,
      skills: skills
        .filter((s) => s.selected && s.name.trim())
        .map((s) => ({
          skillName: s.name.trim().slice(0, 100),
          proficiencyLevel: Math.max(1, Math.min(10, s.proficiencyLevel)),
        })),
      experience: experience
        .filter(
          (e) =>
            e.selected &&
            (e.title.trim() ||
              e.company.trim() ||
              e.startDate.trim() ||
              e.endDate.trim() ||
              e.description.trim()),
        )
        .map((e) => ({
          title: e.title.trim().slice(0, 150) || null,
          company: e.company.trim().slice(0, 150) || null,
          startDate: e.startDate.trim().slice(0, 10) || null,
          endDate: e.isCurrent ? null : e.endDate.trim().slice(0, 10) || null,
          isCurrent: e.isCurrent,
          description: e.description.trim().slice(0, 1000) || null,
        })),
      education: parsedEducation,
      projects: projects
        .filter((p) => p.selected && p.name.trim())
        .map((p) => ({
          name: p.name.trim().slice(0, 150),
          technologies: p.technologies
            .split(",")
            .map((tech) => tech.trim().slice(0, 60))
            .filter(Boolean)
            .slice(0, 30),
          description: p.description.trim().slice(0, 1000) || null,
        })),
    };

    const effectiveCount =
      (payload.summary ? 1 : 0) +
      (payload.skills?.length ?? 0) +
      (payload.experience?.length ?? 0) +
      (payload.education?.length ?? 0) +
      (payload.projects?.length ?? 0);
    if (effectiveCount === 0) {
      setConfirmOpen(false);
      toastError({ message: t("nothingSelected") });
      return;
    }

    setSubmitting(true);
    setPendingAction("confirm");
    try {
      const res = await profileApiRequest.confirmCvAnalysis(
        profileId,
        draft.id,
        payload,
      );
      toastSuccess({
        message: res.data.reviewRequired
          ? t("submittedForReviewToast")
          : t("confirmedToast"),
      });
      onOpenChange(false);
      onConfirmed(res.data.profileCompletionPercent);
    } catch (error) {
      toastError({
        message: messageFrom(error, t("confirmFailed")),
      });
    } finally {
      setSubmitting(false);
      setPendingAction(null);
      setConfirmOpen(false);
    }
  };

  const handleDiscard = async () => {
    if (!canDiscard) return;
    setSubmitting(true);
    setPendingAction("discard");
    try {
      await profileApiRequest.discardCvAnalysis(profileId, draft.id);
      toastSuccess({ message: t("discardedToast") });
      onDiscarded?.();
      onOpenChange(false);
    } catch (error) {
      toastError({
        message: messageFrom(error, t("discardFailed")),
      });
    } finally {
      setSubmitting(false);
      setPendingAction(null);
      setDiscardOpen(false);
    }
  };

  const selectedCount =
    (summarySelected && summaryText.trim() ? 1 : 0) +
    skills.filter((s) => s.selected).length +
    experience.filter((e) => e.selected).length +
    education.filter((ed) => ed.selected).length +
    projects.filter((p) => p.selected).length;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416] sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.08em]">
              <Sparkles className="size-4 text-[#0069d3] dark:text-[#388efa]" />
              {t("dialogTitle")}
            </DialogTitle>
            <DialogDescription className="text-xs text-[#686c72] dark:text-[#9a9fa5]">{t("dialogDescription")}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {draft.isStale && (
              <div className="flex gap-2 rounded-none border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <span>{t("staleNotice")}</span>
              </div>
            )}
            {hasWarnings && (
              <div className="flex gap-2 rounded-none border border-[#0069d3]/30 bg-[#0069d3]/10 p-3 text-xs text-[#0069d3] dark:border-[#388efa]/30 dark:bg-[#388efa]/10 dark:text-[#388efa]">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <div className="space-y-1">
                  {hasOcrNote && <p>{t("ocrNote")}</p>}
                  {(draft.meta.truncated ||
                    draft.meta.warnings.includes("TRUNCATED")) && (
                    <p>{t("warningTruncated")}</p>
                  )}
                  {Array.from(
                    new Set(
                      draft.meta.warnings
                        .filter((w) => w !== "TRUNCATED")
                        .map((w) =>
                          w.startsWith("EMPTY_SECTION:")
                            ? "warningEmptySection"
                            : w.includes("OCR")
                              ? "warningOcrLowQuality"
                              : w.includes("FIELD")
                                ? "warningUnknownFieldDropped"
                                : w.includes("DATE")
                                  ? "warningDateUnparsed"
                                  : "warningGeneric",
                        ),
                    ),
                  ).map((key) => (
                    <p key={key}>{t(key)}</p>
                  ))}
                </div>
              </div>
            )}
            <div className="font-mono text-[11px] tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
              {t("metaSummary", {
                pages: draft.meta.pages,
                chars: draft.meta.chars,
              })}
            </div>

            {draft.payload.summary && (
              <section className="space-y-2">
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em]">
                  {t("summaryTitle")}
                </h3>
                <div
                  className={`rounded-none border p-3 ${summarySelected ? "border-[#0069d3]/40 bg-[#0069d3]/5 dark:border-[#388efa]/40 dark:bg-[#388efa]/10" : "border-[#090a0c]/12 bg-[#f4f5f7] dark:border-white/10 dark:bg-[#1a1d21]"}`}
                >
                  <div className="flex items-start gap-3">
                    <Checkbox
                      checked={summarySelected}
                      onCheckedChange={(v) => setSummarySelected(Boolean(v))}
                      className="mt-2"
                    />
                    <div className="flex-1 space-y-1.5">
                      <Textarea
                        className="rounded-none border-[#090a0c]/15 bg-[#ffffff] text-sm leading-relaxed shadow-none dark:border-white/12 dark:bg-[#121416]"
                        value={summaryText}
                        onChange={(e) => setSummaryText(e.target.value)}
                        placeholder={t("summaryPlaceholder")}
                        maxLength={1500}
                        rows={3}
                      />
                      <p className="text-xs text-[#686c72] dark:text-[#9a9fa5]">
                        {t("summaryApplyHint")}
                      </p>
                    </div>
                  </div>
                </div>
              </section>
            )}

            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em]">{t("skillsTitle")}</h3>
                <span className="font-mono text-xs tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
                  {skills.length}
                </span>
              </div>
              {skills.length === 0 ? (
                <p className="text-sm text-[#686c72] dark:text-[#9a9fa5]">
                  {t("emptySection")}
                </p>
              ) : (
                <div className="space-y-2" ref={skillComboContainerRef}>
                  {skills.map((s, idx) => (
                    <div
                      key={idx}
                      className={`rounded-none border p-3 ${s.selected ? "border-[#0069d3]/40 bg-[#0069d3]/5 dark:border-[#388efa]/40 dark:bg-[#388efa]/10" : "border-[#090a0c]/12 bg-[#f4f5f7] dark:border-white/10 dark:bg-[#1a1d21]"}`}
                    >
                      <div className="flex items-start gap-3">
                        <Checkbox
                          checked={s.selected}
                          onCheckedChange={(v) =>
                            setSkills((prev) =>
                              prev.map((x, i) =>
                                i === idx
                                  ? { ...x, selected: Boolean(v) }
                                  : x,
                              ),
                            )
                          }
                          className="mt-2"
                        />
                        <div className="flex-1 space-y-2">
                          <div className="grid gap-2 sm:grid-cols-2">
                            <div className="relative">
                              <Input
                                autoComplete="off"
                                className={`h-9 rounded-none bg-[#ffffff] shadow-none dark:bg-[#121416] ${
                                  s.inCatalog
                                    ? "border-[#090a0c]/15 dark:border-white/12"
                                    : "border-amber-500/60 dark:border-amber-400/50"
                                }`}
                                value={s.name}
                                onFocus={() => setActiveSkillIdx(idx)}
                                onChange={(e) => {
                                  const nextVal = e.target.value;
                                  setActiveSkillIdx(idx);
                                  setSkills((prev) =>
                                    prev.map((x, i) =>
                                      i === idx
                                        ? {
                                            ...x,
                                            name: nextVal,
                                            inCatalog: false,
                                          }
                                        : x,
                                    ),
                                  );
                                }}
                                placeholder={t("skillCatalogHint")}
                              />
                              {activeSkillIdx === idx && canSuggestSkills && (
                                <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-44 overflow-y-auto rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-1 shadow-lg dark:border-white/15 dark:bg-[#121416]">
                                  {loadingSkillOptions ? (
                                    <div className="flex items-center gap-2 px-2.5 py-1.5 text-xs text-[#686c72] dark:text-[#9a9fa5]">
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                      <span>...</span>
                                    </div>
                                  ) : skillOptions.length > 0 ? (
                                    skillOptions.map((opt) => (
                                      <button
                                        key={opt.id}
                                        type="button"
                                        className="w-full px-2.5 py-1.5 text-left text-xs text-foreground hover:bg-[#0069d3]/10 dark:hover:bg-[#388efa]/15"
                                        onMouseDown={(e) => e.preventDefault()}
                                        onClick={() => {
                                          setSkills((prev) =>
                                            prev.map((x, i) =>
                                              i === idx
                                                ? {
                                                    ...x,
                                                    name: opt.name,
                                                    inCatalog: true,
                                                    selected: true,
                                                  }
                                                : x,
                                            ),
                                          );
                                          setActiveSkillIdx(null);
                                        }}
                                      >
                                        {opt.name}
                                      </button>
                                    ))
                                  ) : (
                                    <div className="px-2.5 py-1.5 text-xs text-[#686c72] dark:text-[#9a9fa5]">
                                      {t("noCatalogMatch")}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                            <select
                              value={s.proficiencyLevel}
                              onChange={(e) =>
                                setSkills((prev) =>
                                  prev.map((x, i) =>
                                    i === idx
                                      ? { ...x, proficiencyLevel: parseInt(e.target.value) }
                                      : x,
                                  ),
                                )
                              }
                              className="flex h-9 rounded-none border border-[#090a0c]/15 bg-[#ffffff] px-3 py-1 font-mono text-sm shadow-none transition-colors focus-visible:border-[#0069d3] focus-visible:outline-none dark:border-white/12 dark:bg-[#121416]"
                            >
                              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                                <option key={n} value={n}>
                                  {n}/10 · {getProficiencyLabel(n)}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {s.inCatalog ? (
                              <span className="inline-flex items-center gap-1 rounded-none border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.04em] text-emerald-700 dark:text-emerald-300">
                                <Check className="h-3 w-3" />
                                {t("inCatalogBadge")}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-none border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.04em] text-amber-700 dark:text-amber-300">
                                <AlertTriangle className="h-3 w-3" />
                                {t("notInCatalogBadge")}
                              </span>
                            )}
                            {s.confidence !== null && s.confidence < 0.5 && (
                              <span className="inline-flex items-center gap-1 rounded-none border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.04em] text-amber-700 dark:text-amber-300">
                                {t("lowConfidence")}
                              </span>
                            )}
                          </div>
                          {s.evidence && (
                            <p className="text-xs text-[#686c72] dark:text-[#9a9fa5]">
                              <span className="font-medium">{t("evidence")}:</span>{" "}
                              {s.evidence}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em]">
                  {t("experienceTitleSection")}
                </h3>
                <span className="font-mono text-xs tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
                  {experience.length}
                </span>
              </div>
              {experience.length === 0 ? (
                <p className="text-sm text-[#686c72] dark:text-[#9a9fa5]">
                  {t("emptySection")}
                </p>
              ) : (
                <div className="space-y-2">
                  {experience.map((e, idx) => (
                    <div
                      key={idx}
                      className={`rounded-none border p-3 ${e.selected ? "border-[#0069d3]/40 bg-[#0069d3]/5 dark:border-[#388efa]/40 dark:bg-[#388efa]/10" : "border-[#090a0c]/12 bg-[#f4f5f7] dark:border-white/10 dark:bg-[#1a1d21]"}`}
                    >
                      <div className="flex items-start gap-3">
                        <Checkbox
                          checked={e.selected}
                          onCheckedChange={(v) =>
                            setExperience((prev) =>
                              prev.map((x, i) =>
                                i === idx
                                  ? { ...x, selected: Boolean(v) }
                                  : x,
                              ),
                            )
                          }
                          className="mt-2"
                        />
                        <div className="flex-1 space-y-2">
                          <Input
                            className="h-9 rounded-none border-[#090a0c]/15 bg-[#ffffff] shadow-none dark:border-white/12 dark:bg-[#121416]"
                            value={e.title}
                            maxLength={150}
                            onChange={(ev) =>
                              setExperience((prev) =>
                                prev.map((x, i) =>
                                  i === idx
                                    ? { ...x, title: ev.target.value }
                                    : x,
                                ),
                              )
                            }
                            placeholder={t("title")}
                          />
                          <Input
                            className="h-9 rounded-none border-[#090a0c]/15 bg-[#ffffff] shadow-none dark:border-white/12 dark:bg-[#121416]"
                            value={e.company}
                            maxLength={150}
                            onChange={(ev) =>
                              setExperience((prev) =>
                                prev.map((x, i) =>
                                  i === idx
                                    ? { ...x, company: ev.target.value }
                                    : x,
                                ),
                              )
                            }
                            placeholder={t("company")}
                          />
                          <div className="grid gap-2 sm:grid-cols-3">
                            <Input
                              className="h-9 rounded-none border-[#090a0c]/15 bg-[#ffffff] shadow-none dark:border-white/12 dark:bg-[#121416]"
                              value={e.startDate}
                              maxLength={10}
                              onChange={(ev) =>
                                setExperience((prev) =>
                                  prev.map((x, i) =>
                                    i === idx
                                      ? { ...x, startDate: ev.target.value }
                                      : x,
                                  ),
                                )
                              }
                              placeholder={t("startDate")}
                            />
                            <Input
                              className="h-9 rounded-none border-[#090a0c]/15 bg-[#ffffff] shadow-none dark:border-white/12 dark:bg-[#121416]"
                              value={e.endDate}
                              maxLength={10}
                              onChange={(ev) =>
                                setExperience((prev) =>
                                  prev.map((x, i) =>
                                    i === idx
                                      ? { ...x, endDate: ev.target.value }
                                      : x,
                                  ),
                                )
                              }
                              placeholder={t("endDate")}
                              disabled={e.isCurrent}
                            />
                            <label className="flex items-center gap-2 text-sm">
                              <Checkbox
                                checked={e.isCurrent}
                                onCheckedChange={(v) =>
                                  setExperience((prev) =>
                                    prev.map((x, i) =>
                                      i === idx
                                        ? {
                                            ...x,
                                            isCurrent: Boolean(v),
                                            endDate: v
                                              ? ""
                                              : x.endDate,
                                          }
                                        : x,
                                    ),
                                  )
                                }
                              />
                              {t("current")}
                            </label>
                          </div>
                          <Textarea
                            className="rounded-none border-[#090a0c]/15 bg-[#ffffff] shadow-none dark:border-white/12 dark:bg-[#121416]"
                            value={e.description}
                            maxLength={1000}
                            onChange={(ev) =>
                              setExperience((prev) =>
                                prev.map((x, i) =>
                                  i === idx
                                    ? { ...x, description: ev.target.value }
                                    : x,
                                ),
                              )
                            }
                            placeholder={t("description")}
                            rows={2}
                          />
                          {e.confidence !== null && e.confidence < 0.5 && (
                            <span className="inline-flex items-center gap-1 rounded-none border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.04em] text-amber-700 dark:text-amber-300">
                              {t("lowConfidence")}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em]">
                  {t("educationTitleSection")}
                </h3>
                <span className="font-mono text-xs tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
                  {education.length}
                </span>
              </div>
              {education.length === 0 ? (
                <p className="text-sm text-[#686c72] dark:text-[#9a9fa5]">
                  {t("emptySection")}
                </p>
              ) : (
                <div className="space-y-2">
                  {education.map((ed, idx) => (
                    <div
                      key={idx}
                      className={`rounded-none border p-3 ${ed.selected ? "border-[#0069d3]/40 bg-[#0069d3]/5 dark:border-[#388efa]/40 dark:bg-[#388efa]/10" : "border-[#090a0c]/12 bg-[#f4f5f7] dark:border-white/10 dark:bg-[#1a1d21]"}`}
                    >
                      <div className="flex items-start gap-3">
                        <Checkbox
                          checked={ed.selected}
                          onCheckedChange={(v) =>
                            setEducation((prev) =>
                              prev.map((x, i) =>
                                i === idx
                                  ? { ...x, selected: Boolean(v) }
                                  : x,
                              ),
                            )
                          }
                          className="mt-2"
                        />
                        <div className="flex-1 space-y-2">
                          <Input
                            className="h-9 rounded-none border-[#090a0c]/15 bg-[#ffffff] shadow-none dark:border-white/12 dark:bg-[#121416]"
                            value={ed.degree}
                            maxLength={150}
                            onChange={(ev) =>
                              setEducation((prev) =>
                                prev.map((x, i) =>
                                  i === idx
                                    ? { ...x, degree: ev.target.value }
                                    : x,
                                ),
                              )
                            }
                            placeholder={t("degree")}
                          />
                          <Input
                            className="h-9 rounded-none border-[#090a0c]/15 bg-[#ffffff] shadow-none dark:border-white/12 dark:bg-[#121416]"
                            value={ed.school}
                            maxLength={150}
                            onChange={(ev) =>
                              setEducation((prev) =>
                                prev.map((x, i) =>
                                  i === idx
                                    ? { ...x, school: ev.target.value }
                                    : x,
                                ),
                              )
                            }
                            placeholder={t("school")}
                          />
                          <div className="grid gap-2 sm:grid-cols-2">
                            <Input
                              className="h-9 rounded-none border-[#090a0c]/15 bg-[#ffffff] shadow-none dark:border-white/12 dark:bg-[#121416]"
                              value={ed.startYear}
                              inputMode="numeric"
                              maxLength={4}
                              onChange={(ev) =>
                                setEducation((prev) =>
                                  prev.map((x, i) =>
                                    i === idx
                                      ? { ...x, startYear: ev.target.value }
                                      : x,
                                  ),
                                )
                              }
                              placeholder={t("startYear")}
                            />
                            <Input
                              className="h-9 rounded-none border-[#090a0c]/15 bg-[#ffffff] shadow-none dark:border-white/12 dark:bg-[#121416]"
                              value={ed.endYear}
                              inputMode="numeric"
                              maxLength={4}
                              onChange={(ev) =>
                                setEducation((prev) =>
                                  prev.map((x, i) =>
                                    i === idx
                                      ? { ...x, endYear: ev.target.value }
                                      : x,
                                  ),
                                )
                              }
                              placeholder={t("endYear")}
                            />
                          </div>
                          <Textarea
                            className="rounded-none border-[#090a0c]/15 bg-[#ffffff] shadow-none dark:border-white/12 dark:bg-[#121416]"
                            value={ed.description}
                            maxLength={1000}
                            onChange={(ev) =>
                              setEducation((prev) =>
                                prev.map((x, i) =>
                                  i === idx
                                    ? { ...x, description: ev.target.value }
                                    : x,
                                ),
                              )
                            }
                            placeholder={t("description")}
                            rows={2}
                          />
                          {ed.confidence !== null && ed.confidence < 0.5 && (
                            <span className="inline-flex items-center gap-1 rounded-none border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.04em] text-amber-700 dark:text-amber-300">
                              {t("lowConfidence")}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em]">
                  {t("projectsTitleSection")}
                </h3>
                <span className="font-mono text-xs tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
                  {projects.length}
                </span>
              </div>
              {projects.length === 0 ? (
                <p className="text-sm text-[#686c72] dark:text-[#9a9fa5]">
                  {t("emptySection")}
                </p>
              ) : (
                <div className="space-y-2">
                  {projects.map((p, idx) => (
                    <div
                      key={idx}
                      className={`rounded-none border p-3 ${p.selected ? "border-[#0069d3]/40 bg-[#0069d3]/5 dark:border-[#388efa]/40 dark:bg-[#388efa]/10" : "border-[#090a0c]/12 bg-[#f4f5f7] dark:border-white/10 dark:bg-[#1a1d21]"}`}
                    >
                      <div className="flex items-start gap-3">
                        <Checkbox
                          checked={p.selected}
                          onCheckedChange={(v) =>
                            setProjects((prev) =>
                              prev.map((x, i) =>
                                i === idx
                                  ? { ...x, selected: Boolean(v) }
                                  : x,
                              ),
                            )
                          }
                          className="mt-2"
                        />
                        <div className="flex-1 space-y-2">
                          <Input
                            className="h-9 rounded-none border-[#090a0c]/15 bg-[#ffffff] shadow-none dark:border-white/12 dark:bg-[#121416]"
                            value={p.name}
                            maxLength={150}
                            onChange={(ev) =>
                              setProjects((prev) =>
                                prev.map((x, i) =>
                                  i === idx
                                    ? { ...x, name: ev.target.value }
                                    : x,
                                ),
                              )
                            }
                            placeholder={t("projectName")}
                          />
                          <Input
                            className="h-9 rounded-none border-[#090a0c]/15 bg-[#ffffff] shadow-none dark:border-white/12 dark:bg-[#121416]"
                            value={p.technologies}
                            onChange={(ev) =>
                              setProjects((prev) =>
                                prev.map((x, i) =>
                                  i === idx
                                    ? { ...x, technologies: ev.target.value }
                                    : x,
                                ),
                              )
                            }
                            placeholder={t("technologies")}
                          />
                          <p className="text-xs text-[#686c72] dark:text-[#9a9fa5]">
                            {t("technologiesHint")}
                          </p>
                          <Textarea
                            className="rounded-none border-[#090a0c]/15 bg-[#ffffff] shadow-none dark:border-white/12 dark:bg-[#121416]"
                            value={p.description}
                            maxLength={1000}
                            onChange={(ev) =>
                              setProjects((prev) =>
                                prev.map((x, i) =>
                                  i === idx
                                    ? { ...x, description: ev.target.value }
                                    : x,
                                ),
                              )
                            }
                            placeholder={t("description")}
                            rows={2}
                          />
                          {p.confidence !== null && p.confidence < 0.5 && (
                            <span className="inline-flex items-center gap-1 rounded-none border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.04em] text-amber-700 dark:text-amber-300">
                              {t("lowConfidence")}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {selectedCount === 0 && (
              <p className="text-sm text-destructive">{t("nothingSelected")}</p>
            )}
          </div>

          <DialogFooter className="gap-2 sm:justify-between">
            {canDiscard && (
              <Button
                type="button"
                variant="destructive"
                className="h-9 rounded-none font-mono text-[11px] uppercase tracking-[0.06em]"
                onClick={() => setDiscardOpen(true)}
                disabled={submitting}
              >
                {pendingAction === "discard" && submitting ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <Trash2 className="size-4" />
                )}
                {t("discardAction")}
              </Button>
            )}
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-9 rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
                onClick={() => onOpenChange(false)}
                disabled={submitting}
              >
                <X className="size-4" />
                {t("cancel")}
              </Button>
              {canConfirm && (
                <Button
                  type="button"
                  className="h-9 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] font-mono text-[11px] uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                  onClick={() => setConfirmOpen(true)}
                  disabled={submitting || selectedCount === 0}
                >
                  {pendingAction === "confirm" && submitting ? (
                    <Loader2 className="animate-spin" />
                  ) : (
                    <Check className="size-4" />
                  )}
                  {t("confirmAction")}
                </Button>
              )}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent className="rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("confirmAction")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("confirmReviewDescription", { count: selectedCount })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={submitting}
              className="rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
            >
              {tCommon("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              className="rounded-none border border-[#090a0c] bg-[#090a0c] font-mono text-[11px] uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
              onClick={handleConfirm}
              disabled={submitting}
            >
              {pendingAction === "confirm" && submitting && (
                <Loader2 className="animate-spin" />
              )}
              {t("confirmAction")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={discardOpen} onOpenChange={setDiscardOpen}>
        <AlertDialogContent className="rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("discardTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("discardDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={submitting}
              className="rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
            >
              {tCommon("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              className="rounded-none bg-destructive font-mono text-[11px] uppercase tracking-[0.06em] text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDiscard}
              disabled={submitting}
            >
              {pendingAction === "discard" && submitting && (
                <Loader2 className="animate-spin" />
              )}
              {t("discardAction")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
