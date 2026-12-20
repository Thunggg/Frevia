"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  Eye,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "@/components/icons";

import { profileApiRequest } from "@/apiRequests/profile";
import jobAlertApiRequest from "@/apiRequests/job-alert";
import { DashboardPageHeader } from "@/components/dashboard-page-header";
import { useActionPermission } from "@/hooks/use-action-permission";
import { useBackendMessage } from "@/hooks/use-backend-message";
import { ApiFail } from "@/lib/http";
import { Badge } from "@repo/ui/components/shadcn/badge";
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
import { Label } from "@repo/ui/components/shadcn/label";
import { Switch } from "@repo/ui/components/shadcn/switch";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import {
  ManageJobAlertMessage,
  type CreateJobAlertBodyType,
  type JobAlertFrequencyType,
  type JobAlertType,
  type NotificationChannelType,
} from "@shared/types";

import { JobAlertDetailDialog } from "./job-alert-detail-dialog";
import "@/app/components/home-landing.css";

type JobAlertsContentProps = {
  initialJobAlerts: JobAlertType[];
};

export function JobAlertsContent({
  initialJobAlerts,
}: JobAlertsContentProps) {
  const t = useTranslations("jobAlerts");
  const format = useFormatter();
  const translateMessage = useBackendMessage();

  const { can } = useActionPermission();
  const canViewJobAlerts = can("GET", "/api/job-alerts");
  const canViewJobAlertDetail = can("GET", "/api/job-alerts/:id");
  const canViewMatchingJobs = can("GET", "/api/job-alerts/:id/matching-jobs");
  const canCreateJobAlert = can("POST", "/api/job-alerts");
  const canUpdateJobAlert = can("PATCH", "/api/job-alerts/:id");
  const canDeleteJobAlert = can("DELETE", "/api/job-alerts/:id");

  const [alerts, setAlerts] = useState<JobAlertType[]>(initialJobAlerts);
  const [searchQuery, setSearchQuery] = useState("");

  // Modal State (Create & Edit)
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingAlert, setEditingAlert] = useState<JobAlertType | null>(null);

  // Form State
  const [name, setName] = useState("");
  const [keywords, setKeywords] = useState("");
  const [skillInput, setSkillInput] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [skillOptions, setSkillOptions] = useState<
    Array<{ id: number; name: string }>
  >([]);
  const [isSkillMenuOpen, setIsSkillMenuOpen] = useState(false);
  const [isSearchingSkills, setIsSearchingSkills] = useState(false);
  const skillPickerRef = useRef<HTMLDivElement>(null);
  const [frequency, setFrequency] = useState<JobAlertFrequencyType>("DAILY");
  const [channels, setChannels] = useState<NotificationChannelType[]>(["IN_APP"]);
  const [formErrors, setFormErrors] = useState<{
    criteria?: string;
    skills?: string;
    channels?: string;
  }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Delete & Detail Dialog State
  const [deletingAlert, setDeletingAlert] = useState<JobAlertType | null>(null);
  const [viewingAlert, setViewingAlert] = useState<JobAlertType | null>(null);

  const isLimitReached = alerts.length >= 10;

  const formatDate = (value: string | Date) =>
    format.dateTime(new Date(value), {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  // Filter alerts by query
  const filteredAlerts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return alerts;
    return alerts.filter((alert) => {
      const matchName = alert.name?.toLowerCase().includes(q);
      const matchKeywords = alert.keywords?.toLowerCase().includes(q);
      const matchSkills = alert.skills.some((s) => s.toLowerCase().includes(q));
      return Boolean(matchName || matchKeywords || matchSkills);
    });
  }, [alerts, searchQuery]);

  // Close skill dropdown on outside click
  useEffect(() => {
    if (!isSkillMenuOpen) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!skillPickerRef.current?.contains(event.target as Node)) {
        setIsSkillMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, [isSkillMenuOpen]);

  // Search official Skill catalog (same API & UX as Create Job)
  useEffect(() => {
    if (!isDialogOpen || !isSkillMenuOpen) return;
    const search = skillInput.trim();
    let cancelled = false;
    const timeoutId = window.setTimeout(
      async () => {
        setIsSearchingSkills(true);
        try {
          const response = await profileApiRequest.searchSkillSuggestions(search);
          if (!cancelled && response.success && Array.isArray(response.data)) {
            setSkillOptions(response.data);
          }
        } catch {
          if (!cancelled) setSkillOptions([]);
        } finally {
          if (!cancelled) setIsSearchingSkills(false);
        }
      },
      search ? 250 : 0,
    );

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [isDialogOpen, isSkillMenuOpen, skillInput]);

  const availableSkillOptions = useMemo(
    () =>
      skillOptions.filter(
        (opt) =>
          !skills.some((s) => s.toLowerCase() === opt.name.toLowerCase()),
      ),
    [skillOptions, skills],
  );

  // Open Create Dialog
  const handleOpenCreate = () => {
    if (!canCreateJobAlert) return;
    setEditingAlert(null);
    setName("");
    setKeywords("");
    setSkillInput("");
    setSkills([]);
    setIsSkillMenuOpen(false);
    setFrequency("DAILY");
    setChannels(["IN_APP"]);
    setFormErrors({});
    setIsDialogOpen(true);
  };

  // Open Edit Dialog
  const handleOpenEdit = (alert: JobAlertType) => {
    if (!canUpdateJobAlert) return;
    setEditingAlert(alert);
    setName(alert.name ?? "");
    setKeywords(alert.keywords ?? "");
    setSkillInput("");
    setSkills(alert.skills ?? []);
    setIsSkillMenuOpen(false);
    setFrequency(alert.frequency);
    setChannels(alert.channels ?? ["IN_APP"]);
    setFormErrors({});
    setIsDialogOpen(true);
  };

  // Select canonical skill from catalog dropdown
  const handleSelectSkill = (skillName: string) => {
    const trimmed = skillName.trim();
    if (!trimmed) return;
    if (skills.length >= 20) {
      setFormErrors((prev) => ({ ...prev, skills: t("maxSkillsReached") }));
      return;
    }
    if (!skills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setSkills((prev) => [...prev, trimmed]);
    }
    setFormErrors((prev) => ({ ...prev, criteria: undefined, skills: undefined }));
    setSkillInput("");
    setIsSkillMenuOpen(false);
  };

  // Remove skill tag
  const handleRemoveSkill = (skillToRemove: string) => {
    setSkills((prev) => prev.filter((s) => s !== skillToRemove));
    setFormErrors((prev) => ({ ...prev, skills: undefined }));
  };

  // Toggle active state
  const handleToggleActive = async (alert: JobAlertType) => {
    if (!canUpdateJobAlert) return;
    const newActive = !alert.isActive;
    const prevAlerts = [...alerts];

    // Optimistic Update
    setAlerts((prev) =>
      prev.map((a) => (a.id === alert.id ? { ...a, isActive: newActive } : a)),
    );

    try {
      await jobAlertApiRequest.update(alert.id, { isActive: newActive });
      toastSuccess({
        message: newActive ? t("statusActive") : t("statusPaused"),
      });
    } catch {
      setAlerts(prevAlerts);
      toastError({ message: t("updateFailed") });
    }
  };

  // Save (Create or Edit)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingAlert && !canUpdateJobAlert) return;
    if (!editingAlert && !canCreateJobAlert) return;

    const nextErrors: {
      criteria?: string;
      skills?: string;
      channels?: string;
    } = {};

    if (!keywords.trim() && skills.length === 0) {
      nextErrors.criteria = translateMessage(
        ManageJobAlertMessage.KEYWORD_OR_SKILL_REQUIRED,
      );
    }
    if (skills.length > 20) {
      nextErrors.skills = t("maxSkillsReached");
    }
    if (channels.length === 0) {
      nextErrors.channels = t("channelsRequired");
    }

    if (Object.keys(nextErrors).length > 0) {
      setFormErrors(nextErrors);
      toastError({
        message:
          nextErrors.criteria || nextErrors.skills || nextErrors.channels || "",
      });
      return;
    }

    setFormErrors({});
    setIsSubmitting(true);
    try {
      if (editingAlert) {
        const updatePayload = {
          name: name.trim() || null,
          keywords: keywords.trim() || null,
          skills,
          frequency,
          channels,
        };
        const res = await jobAlertApiRequest.update(
          editingAlert.id,
          updatePayload,
        );
        const updated = res.data;
        setAlerts((prev) =>
          prev.map((a) => (a.id === editingAlert.id ? updated : a)),
        );
        toastSuccess({ message: t("updated") });
      } else {
        const createPayload: CreateJobAlertBodyType = {
          name: name.trim() || undefined,
          keywords: keywords.trim() || null,
          skills,
          frequency,
          channels,
        };
        const res = await jobAlertApiRequest.create(createPayload);
        const created = res.data;
        setAlerts((prev) => [created, ...prev]);
        toastSuccess({ message: t("created") });
      }
      setIsDialogOpen(false);
    } catch (err: unknown) {
      const msg =
        err instanceof ApiFail
          ? (err.response?.error?.message ?? err.message)
          : (err as { message?: string })?.message;
      toastError({
        message: msg || (editingAlert ? t("updateFailed") : t("createFailed")),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Alert
  const handleDeleteConfirm = async () => {
    if (!deletingAlert || !canDeleteJobAlert) return;
    const targetId = deletingAlert.id;
    const prevAlerts = [...alerts];

    setAlerts((prev) => prev.filter((a) => a.id !== targetId));
    setIsSubmitting(true);

    try {
      await jobAlertApiRequest.delete(targetId);
      toastSuccess({ message: t("deleted") });
      setDeletingAlert(null);
    } catch {
      setAlerts(prevAlerts);
      toastError({ message: t("deleteFailed") });
    } finally {
      setIsSubmitting(false);
    }
  };

  const getAlertTitle = (alert: JobAlertType) => {
    if (alert.name?.trim()) return alert.name;
    if (alert.keywords?.trim()) return alert.keywords;
    if (alert.skills?.length) return alert.skills.join(" • ");
    return t("title");
  };

  return (
    <div className="frevia-landing flex min-h-0 flex-1 flex-col bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)]">
      {/* Header Banner */}
      <DashboardPageHeader
        title={t("title")}
        description={t("subtitle")}
        actions={
          <>
            {canViewJobAlerts && (
              <span className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-3 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] tabular-nums text-[var(--lp-fg-muted)]">
                {t("limitIndicator", { count: alerts.length })}
              </span>
            )}
            {canCreateJobAlert && (
              <Button
                onClick={handleOpenCreate}
                disabled={isLimitReached}
                className="h-10 cursor-pointer gap-1.5 rounded-none border border-[var(--lp-inv-bg)] bg-[var(--lp-inv-bg)] px-4 text-xs font-medium text-[var(--lp-inv-fg)] shadow-none transition-colors hover:border-[var(--lp-accent)] hover:bg-[var(--lp-accent)] hover:text-white"
              >
                <Plus className="size-4" />
                {t("createAlert")}
              </Button>
            )}
          </>
        }
      />

      {/* Main Content */}
      <section className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-8 sm:px-8 lg:px-10">
        {/* Controls: Search */}
        {alerts.length > 0 && (
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative max-w-md flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[var(--lp-fg-muted)]" />
              <Input
                type="text"
                placeholder={t("searchPlaceholder")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-10 rounded-none border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] pr-9 pl-10 text-sm shadow-none focus-visible:border-[var(--lp-accent)] focus-visible:ring-0"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-[var(--lp-fg-muted)] hover:text-[var(--lp-fg)]"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* List Content */}
        {!canViewJobAlerts ? (
          <div className="rounded-none border border-dashed border-[var(--lp-ring)] bg-[var(--lp-surface)] px-6 py-16 text-center">
            <div className="mx-auto mb-4 flex size-12 items-center justify-center border border-[var(--lp-ring)] bg-[var(--lp-bg)] text-[var(--lp-fg-muted)]">
              <Bell className="size-6" />
            </div>
            <h2 className="text-lg font-medium text-[var(--lp-fg)]">
              {t("emptyTitle")}
            </h2>
            <p className="mx-auto mt-2 max-w-sm text-sm text-[var(--lp-fg-muted)]">
              {t("emptyHint")}
            </p>
          </div>
        ) : alerts.length === 0 ? (
          <div className="rounded-none border border-dashed border-[var(--lp-ring)] bg-[var(--lp-surface)] px-6 py-16 text-center">
            <div className="mx-auto mb-4 flex size-12 items-center justify-center border border-[var(--lp-accent)]/25 bg-[var(--lp-accent-glow)] text-[var(--lp-accent)]">
              <Bell className="size-6" />
            </div>
            <h2 className="text-lg font-medium text-[var(--lp-fg)]">
              {t("emptyTitle")}
            </h2>
            <p className="mx-auto mt-2 max-w-sm text-sm text-[var(--lp-fg-muted)]">
              {t("emptyHint")}
            </p>
            {canCreateJobAlert && (
              <Button
                onClick={handleOpenCreate}
                className="mt-6 h-10 cursor-pointer rounded-none border border-[var(--lp-inv-bg)] bg-[var(--lp-inv-bg)] px-5 text-xs font-medium text-[var(--lp-inv-fg)] shadow-none hover:border-[var(--lp-accent)] hover:bg-[var(--lp-accent)] hover:text-white"
              >
                <Plus className="mr-1.5 size-4" />
                {t("createAlert")}
              </Button>
            )}
          </div>
        ) : filteredAlerts.length === 0 ? (
          <div className="rounded-none border border-dashed border-[var(--lp-ring)] bg-[var(--lp-surface)] px-6 py-12 text-center">
            <div className="mx-auto mb-3 flex size-11 items-center justify-center border border-[var(--lp-ring)] bg-[var(--lp-bg)] text-[var(--lp-fg-muted)]">
              <Search className="size-5" />
            </div>
            <h3 className="text-base font-medium text-[var(--lp-fg)]">
              {t("noResults")}
            </h3>
            <p className="mt-1 text-xs text-[var(--lp-fg-muted)]">
              &ldquo;{searchQuery}&rdquo;
            </p>
            <Button
              variant="outline"
              className="mt-4 h-9 cursor-pointer rounded-none border-[var(--lp-ring)] font-mono text-xs uppercase tracking-[0.06em] shadow-none hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
              onClick={() => setSearchQuery("")}
            >
              <X className="mr-1.5 size-3.5" />
              {t("resetFilter")}
            </Button>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredAlerts.map((alert) => (
              <article
                key={alert.id}
                className="group flex min-h-60 flex-col rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-5 transition-colors duration-150 hover:border-[var(--lp-accent)] hover:bg-[var(--lp-bg)]"
              >
                {/* Header: Title & Switch */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1.5 flex items-center gap-2">
                      <span
                        className={`inline-block size-2 rounded-none ${
                          alert.isActive
                            ? "bg-[var(--lp-accent)]"
                            : "bg-[var(--lp-fg-muted)]/40"
                        }`}
                      />
                      <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[var(--lp-fg-muted)]">
                        {alert.isActive ? t("statusActive") : t("statusPaused")}
                      </span>
                      <span className="text-[11px] text-[var(--lp-fg-muted)]/50">
                        •
                      </span>
                      <span className="font-mono text-[10.5px] text-[var(--lp-fg-muted)]">
                        {t("createdAt", { date: formatDate(alert.createdAt) })}
                      </span>
                    </div>
                    <h2 className="line-clamp-1 text-base font-medium tracking-[-0.01em] text-[var(--lp-fg)]">
                      {getAlertTitle(alert)}
                    </h2>
                  </div>
                  <Switch
                    checked={alert.isActive}
                    disabled={!canUpdateJobAlert}
                    onCheckedChange={() => handleToggleActive(alert)}
                    aria-label={
                      alert.isActive ? t("togglePaused") : t("toggleActive")
                    }
                  />
                </div>

                {/* Criteria: Keywords & Skills */}
                <div className="mt-3 flex-1 space-y-2">
                  {alert.keywords && (
                    <p className="text-xs text-[var(--lp-fg-muted)]">
                      <span className="font-medium text-[var(--lp-fg)]">
                        {t("keywordsLabel")}:{" "}
                      </span>
                      {alert.keywords}
                    </p>
                  )}
                  {alert.skills?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {alert.skills.map((skill) => (
                        <Badge
                          key={skill}
                          variant="secondary"
                          className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] font-mono text-[10.5px] font-normal text-[var(--lp-fg-sub)]"
                        >
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                {/* Configuration Meta */}
                <div className="mt-4 flex items-center justify-between border-t border-[var(--lp-ring)] pt-3 text-[11px] text-[var(--lp-fg-muted)]">
                  <span className="font-mono uppercase tracking-[0.06em]">
                    {alert.frequency === "INSTANT"
                      ? t("frequencyInstant")
                      : alert.frequency === "WEEKLY"
                        ? t("frequencyWeekly")
                        : t("frequencyDaily")}
                  </span>
                  <div className="flex gap-1.5">
                    {alert.channels?.includes("IN_APP") && (
                      <Badge
                        variant="outline"
                        className="rounded-none border-[var(--lp-ring)] px-1.5 py-0 font-mono text-[10px] uppercase"
                      >
                        In-App
                      </Badge>
                    )}
                    {alert.channels?.includes("EMAIL") && (
                      <Badge
                        variant="outline"
                        className="rounded-none border-[var(--lp-ring)] px-1.5 py-0 font-mono text-[10px] uppercase"
                      >
                        Email
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="mt-4 flex items-center justify-between gap-2 pt-1">
                  {(canViewMatchingJobs || canViewJobAlertDetail) && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setViewingAlert(alert)}
                      className="h-8 flex-1 cursor-pointer rounded-none border-[var(--lp-ring)] bg-transparent text-xs font-medium shadow-none hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
                    >
                      <Eye className="mr-1.5 size-3.5" />
                      {canViewMatchingJobs
                        ? t("viewMatchingJobs")
                        : t("viewDetails")}
                    </Button>
                  )}
                  {canUpdateJobAlert && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 cursor-pointer rounded-none text-[var(--lp-fg-muted)] hover:bg-[var(--lp-surface)] hover:text-[var(--lp-fg)]"
                      aria-label={t("editAlert")}
                      onClick={() => handleOpenEdit(alert)}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                  )}
                  {canDeleteJobAlert && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 cursor-pointer rounded-none text-[var(--lp-error)]/75 hover:bg-[var(--lp-error)]/10 hover:text-[var(--lp-error)]"
                      aria-label={t("deleteAlert")}
                      onClick={() => setDeletingAlert(alert)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Create / Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-6 font-sans shadow-2xl sm:max-w-lg dark:border-white/12 dark:bg-[#121416]">
          <DialogHeader>
            <DialogTitle className="text-lg font-medium tracking-[-0.02em] text-[#090a0c] dark:text-[#f0f2f5]">
              {editingAlert ? t("editAlert") : t("createAlert")}
            </DialogTitle>
            <DialogDescription className="text-xs text-[#686c72] dark:text-[#9a9fa5]">
              {t("subtitle")}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {/* Alert Name */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="alert-name" className="text-xs font-medium">
                  {t("nameLabel")}
                </Label>
                <span className="font-mono text-[10px] tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
                  {name.length}/100
                </span>
              </div>
              <Input
                id="alert-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("namePlaceholder")}
                maxLength={100}
                className="h-10 rounded-none border-[#090a0c]/15 bg-[#f4f5f7] text-sm shadow-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21]"
              />
            </div>

            {/* Keywords */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="alert-keywords" className="text-xs font-medium">
                  {t("keywordsLabel")}
                </Label>
                <span className="font-mono text-[10px] tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
                  {keywords.length}/200
                </span>
              </div>
              <Input
                id="alert-keywords"
                value={keywords}
                onChange={(e) => {
                  setKeywords(e.target.value);
                  if (formErrors.criteria) {
                    setFormErrors((prev) => ({ ...prev, criteria: undefined }));
                  }
                }}
                placeholder={t("keywordsPlaceholder")}
                maxLength={200}
                aria-invalid={Boolean(formErrors.criteria)}
                className="h-10 rounded-none border-[#090a0c]/15 bg-[#f4f5f7] text-sm shadow-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21]"
              />
            </div>

            {/* Skills Picker (Official Skill Catalog — same as Create Job) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="skill-input" className="text-xs font-medium">
                  {t("skillsLabel")}
                </Label>
                <span className="font-mono text-[10px] tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
                  {skills.length}/20
                </span>
              </div>
              <div ref={skillPickerRef} className="relative">
                <Input
                  id="skill-input"
                  value={skillInput}
                  disabled={skills.length >= 20}
                  onFocus={() => setIsSkillMenuOpen(true)}
                  onChange={(e) => {
                    setSkillInput(e.target.value);
                    setIsSkillMenuOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      const exact = availableSkillOptions.find(
                        (opt) =>
                          opt.name.toLowerCase() ===
                          skillInput.trim().toLowerCase(),
                      );
                      const pick = exact ?? availableSkillOptions[0];
                      if (pick) handleSelectSkill(pick.name);
                    } else if (e.key === "Escape") {
                      setIsSkillMenuOpen(false);
                    }
                  }}
                  placeholder={
                    skills.length >= 20
                      ? t("maxSkillsReached")
                      : t("skillSearchPlaceholder")
                  }
                  maxLength={100}
                  aria-invalid={Boolean(formErrors.criteria || formErrors.skills)}
                  className="h-10 rounded-none border-[#090a0c]/15 bg-[#f4f5f7] text-sm shadow-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21]"
                />
                {isSkillMenuOpen && skills.length < 20 && (
                  <div className="absolute z-20 mt-1 max-h-52 w-full overflow-y-auto rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-1.5 shadow-lg dark:border-white/12 dark:bg-[#121416]">
                    {isSearchingSkills ? (
                      <div className="flex items-center justify-center py-3 text-xs text-[#686c72] dark:text-[#9a9fa5]">
                        <Loader2 className="size-4 animate-spin" />
                      </div>
                    ) : availableSkillOptions.length === 0 ? (
                      <div className="px-2.5 py-2 text-xs text-[#686c72] dark:text-[#9a9fa5]">
                        {t("noSkillFound")}
                      </div>
                    ) : (
                      availableSkillOptions.map((skill) => (
                        <button
                          key={skill.id}
                          type="button"
                          onClick={() => handleSelectSkill(skill.name)}
                          className="flex w-full cursor-pointer items-center justify-between px-2.5 py-1.5 text-left text-xs text-[#090a0c] transition-colors hover:bg-[#f4f5f7] hover:text-[#0069d3] dark:text-[#f0f2f5] dark:hover:bg-[#1a1d21] dark:hover:text-[#388efa]"
                        >
                          <span>{skill.name}</span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
              {skills.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-2">
                  {skills.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex items-center gap-1 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] px-2.5 py-1 font-mono text-[11px] text-[#090a0c] dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5]"
                    >
                      {skill}
                      <button
                        type="button"
                        onClick={() => handleRemoveSkill(skill)}
                        className="cursor-pointer text-[#686c72] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:text-[#f0f2f5]"
                      >
                        <X className="size-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              {(formErrors.criteria || formErrors.skills) && (
                <p className="text-xs text-[#e7000b] dark:text-[#ff6467]">
                  {formErrors.skills || formErrors.criteria}
                </p>
              )}
            </div>

            {/* Frequency Selection */}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">{t("frequencyLabel")}</Label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { value: "INSTANT" as const, label: t("frequencyInstant") },
                  { value: "DAILY" as const, label: t("frequencyDaily") },
                  { value: "WEEKLY" as const, label: t("frequencyWeekly") },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setFrequency(opt.value)}
                    className={`cursor-pointer rounded-none border p-2.5 text-center font-mono text-[11px] uppercase tracking-[0.06em] transition-colors ${
                      frequency === opt.value
                        ? "border-[#0069d3] bg-[#0069d3]/10 font-semibold text-[#0069d3] dark:border-[#388efa] dark:bg-[#388efa]/15 dark:text-[#388efa]"
                        : "border-[#090a0c]/12 bg-[#f4f5f7] text-[#686c72] hover:border-[#090a0c]/30 dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#9a9fa5]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Channels Selection */}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">{t("channelsLabel")}</Label>
              <div className="flex gap-4 pt-1">
                <label className="flex cursor-pointer items-center gap-2 text-xs text-[#090a0c] dark:text-[#f0f2f5]">
                  <Checkbox
                    checked={channels.includes("IN_APP")}
                    onCheckedChange={(checked) => {
                      if (checked) {
                        setChannels((prev) =>
                          prev.includes("IN_APP") ? prev : [...prev, "IN_APP"],
                        );
                        setFormErrors((prev) => ({
                          ...prev,
                          channels: undefined,
                        }));
                      } else {
                        setChannels((prev) => prev.filter((c) => c !== "IN_APP"));
                      }
                    }}
                  />
                  {t("channelInApp")}
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-[#090a0c] dark:text-[#f0f2f5]">
                  <Checkbox
                    checked={channels.includes("EMAIL")}
                    onCheckedChange={(checked) => {
                      if (checked) {
                        setChannels((prev) =>
                          prev.includes("EMAIL") ? prev : [...prev, "EMAIL"],
                        );
                        setFormErrors((prev) => ({
                          ...prev,
                          channels: undefined,
                        }));
                      } else {
                        setChannels((prev) => prev.filter((c) => c !== "EMAIL"));
                      }
                    }}
                  />
                  {t("channelEmail")}
                </label>
              </div>
              {formErrors.channels && (
                <p className="text-xs text-[#e7000b] dark:text-[#ff6467]">
                  {formErrors.channels}
                </p>
              )}
            </div>

            <DialogFooter className="mt-6 flex gap-2 border-t border-[#090a0c]/10 pt-4 dark:border-white/10">
              <Button
                type="button"
                variant="outline"
                className="h-9 cursor-pointer rounded-none border-[#090a0c]/15 text-xs shadow-none dark:border-white/15"
                disabled={isSubmitting}
                onClick={() => setIsDialogOpen(false)}
              >
                {t("cancel")}
              </Button>
              <Button
                type="submit"
                className="h-9 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] px-5 text-xs font-medium text-[#fafafa] shadow-none hover:border-[#0069d3] hover:bg-[#0069d3] dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                disabled={isSubmitting}
              >
                {isSubmitting ? t("saving") : t("save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Detail & Matching Jobs Dialog */}
      <JobAlertDetailDialog
        alert={viewingAlert}
        open={Boolean(viewingAlert)}
        onOpenChange={(nextOpen) => !nextOpen && setViewingAlert(null)}
        canViewMatchingJobs={canViewMatchingJobs}
      />

      {/* Delete Confirmation Dialog */}
      {deletingAlert && (
        <Dialog open onOpenChange={(open) => !open && setDeletingAlert(null)}>
          <DialogContent className="rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-6 font-sans shadow-xl sm:max-w-sm dark:border-white/12 dark:bg-[#121416]">
            <DialogHeader>
              <DialogTitle className="text-lg font-medium tracking-[-0.02em] text-[#090a0c] dark:text-[#f0f2f5]">
                {t("deleteTitle")}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#686c72] dark:text-[#9a9fa5]">
                {t("deleteHint", { name: getAlertTitle(deletingAlert) })}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="mt-4 flex gap-2">
              <Button
                variant="outline"
                className="h-9 cursor-pointer rounded-none border-[#090a0c]/15 text-xs shadow-none dark:border-white/15"
                disabled={isSubmitting}
                onClick={() => setDeletingAlert(null)}
              >
                {t("cancel")}
              </Button>
              <Button
                variant="destructive"
                className="h-9 cursor-pointer rounded-none bg-[#e7000b] text-xs font-medium text-white shadow-none hover:bg-[#c80009]"
                disabled={isSubmitting}
                onClick={handleDeleteConfirm}
              >
                {isSubmitting ? t("deleting") : t("confirmDelete")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
