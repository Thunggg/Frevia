"use client";

import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  Award,
  BriefcaseBusiness,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
} from "@/components/icons";
import { AlertTriangle, CheckCircle2, Eye, Save, X } from "lucide-react";

import { FreelancerProfessionalSkeleton } from "@/components/profile/profile-skeletons";
import { profileApiRequest } from "@/apiRequests/profile";
import { profileRevisionApiRequest } from "@/apiRequests/profile-revision";
import { useActionPermission } from "@/hooks/use-action-permission";
import { ProfileReviewStatus } from "@/components/profile-review-status";
import {
  MatchingProgressBar,
  readPersistedActiveJobId,
  setCvPanelMounted,
  subscribePersistedActiveJobId,
  writePersistedActiveJobId,
} from "@/components/matching-progress-bar";
import { CvAnalysisDialog } from "./cv-analysis-dialog";
import { ApiFail } from "@/lib/http";
import {
  AvailabilityStatus,
  type AvailabilityStatusType,
  type CvAnalysisDraftType,
  type FreelancerProfileDetailType,
  type FreelancerSkillType,
  type PortfolioItemType,
  type ProfileRevisionType,
  type UpdatePortfolioType,
} from "@shared/types";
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
import { Badge } from "@repo/ui/components/shadcn/badge";
import { Button } from "@repo/ui/components/shadcn/button";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/shadcn/select";
import { Textarea } from "@repo/ui/components/shadcn/textarea";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";

const MAX_CV_SIZE = 10 * 1024 * 1024;

type Props = {
  profileId: number;
  userId: number | null;
};

type ProfessionalForm = {
  title: string;
  bio: string;
  availabilityStatus: AvailabilityStatusType;
  experience: string;
  education: string;
  certifications: string;
  languages: string;
};

type PortfolioForm = {
  title: string;
  description: string;
  technologies: string;
  projectUrl: string;
};

type SkillOption = { id: number; name: string };

function splitValues(value: string) {
  return value
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function joinValues(values: string[] | null | undefined) {
  return values?.join("\n") ?? "";
}

function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiFail) {
    return (
      error.response.error.details?.[0]?.message ?? error.response.error.message
    );
  }
  return error instanceof Error ? error.message : fallback;
}

export function FreelancerProfessionalSettings({ profileId }: Props) {
  const t = useTranslations("freelancerProfile");
  const router = useRouter();
  const searchParams = useSearchParams();

  const { can } = useActionPermission();
  const canUpdateProfile = can("PUT", "/api/profiles/:id");
  const canAddSkill = can("POST", "/api/profiles/:id/skills");
  const canDeleteSkill = can("DELETE", "/api/profiles/skills/:id");
  const canGetSkillSuggestions = can("GET", "/api/profiles/skills/suggestions");
  const canAddPortfolio = can("POST", "/api/profiles/:id/portfolios");
  const canUpdatePortfolio = can("PUT", "/api/profiles/portfolios/:id");
  const canDeletePortfolio = can("DELETE", "/api/profiles/portfolios/:id");
  const canUploadCv = can("POST", "/api/profiles/:id/cv");
  const canDownloadCv = can("GET", "/api/profiles/:id/cv/file");
  const canAnalyzeCv = can("POST", "/api/profiles/:id/cv/analyze");
  const canDeleteCv = can("DELETE", "/api/profiles/:id/cv");
  const canViewCvAnalysis = can("GET", "/api/profiles/:id/cv/analysis");

  const [profile, setProfile] = useState<FreelancerProfileDetailType | null>(null);
  const [skills, setSkills] = useState<FreelancerSkillType[]>([]);
  const [portfolios, setPortfolios] = useState<PortfolioItemType[]>([]);
  const [profileRevision, setProfileRevision] = useState<ProfileRevisionType | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<string | null>(null);

  // Form states
  const [form, setForm] = useState<ProfessionalForm>({
    title: "",
    bio: "",
    availabilityStatus: AvailabilityStatus.AVAILABLE,
    experience: "",
    education: "",
    certifications: "",
    languages: "",
  });

  // Skill management
  const [skillDialogOpen, setSkillDialogOpen] = useState(false);
  const [skillName, setSkillName] = useState("");
  const [skillLevel, setSkillLevel] = useState("5");
  const [skillOptions, setSkillOptions] = useState<SkillOption[]>([]);
  const [isSkillMenuOpen, setIsSkillMenuOpen] = useState(false);
  const skillPickerRef = useRef<HTMLDivElement>(null);
  const [skillToDelete, setSkillToDelete] = useState<FreelancerSkillType | null>(null);

  // Portfolio management
  const [portfolioEditor, setPortfolioEditor] = useState<PortfolioItemType | "new" | null>(null);
  const [portfolioForm, setPortfolioForm] = useState<PortfolioForm>({
    title: "",
    description: "",
    technologies: "",
    projectUrl: "",
  });
  const [portfolioToDelete, setPortfolioToDelete] = useState<PortfolioItemType | null>(null);

  // CV management
  const cvInputRef = useRef<HTMLInputElement>(null);
  const [cvToDelete, setCvToDelete] = useState(false);
  const [cvAnalysisDraft, setCvAnalysisDraft] = useState<CvAnalysisDraftType | null>(null);
  const [cvAnalysisDialogOpen, setCvAnalysisDialogOpen] = useState(false);
  const [cvUploadingFile, setCvUploadingFile] = useState<{
    name: string;
    mode: "upload" | "replace";
  } | null>(null);
  const [cvError, setCvError] = useState<string | null>(null);
  const [cvLastUpdatedAt, setCvLastUpdatedAt] = useState<string | null>(null);
  const cvParseStorageKey = `frevia_cv_parse_job_${profileId}`;
  const [cvParseJobId, setCvParseJobIdState] = useState<string | null>(null);
  const [cvParsePercent, setCvParsePercent] = useState<number | null>(null);
  const [cvParseCompletedToken, setCvParseCompletedToken] = useState(0);

  useEffect(() => {
    setCvPanelMounted(true);
    return () => setCvPanelMounted(false);
  }, []);

  useEffect(() => {
    const restored = readPersistedActiveJobId(cvParseStorageKey);
    if (restored) {
      setCvParseJobIdState(restored);
    }
    // Subscribe so if an in-flight analyzeCvAsync from a prior mount resolves
    // right after navigating away and back, this mounted instance picks it up immediately.
    return subscribePersistedActiveJobId(cvParseStorageKey, (nextJobId) => {
      setCvParseJobIdState(nextJobId);
    });
  }, [cvParseStorageKey]);

  // Reconcile with backend active parse job (recovers jobs started right before
  // navigating away, across tabs, or when localStorage was not yet updated).
  useEffect(() => {
    if (!canAnalyzeCv || !profile?.freelancerProfile?.cvFileName) return;
    let active = true;
    profileApiRequest
      .getActiveCvAnalysisJob(profileId)
      .then((res) => {
        if (!active) return;
        const activeJobId = res.data?.jobId ?? null;
        if (activeJobId) {
          writePersistedActiveJobId(cvParseStorageKey, activeJobId);
          setCvParseJobIdState(activeJobId);
        }
      })
      .catch(() => {
        // Ignore transient lookup errors; localStorage restoration still handles active jobs
      });
    return () => {
      active = false;
    };
  }, [canAnalyzeCv, cvParseStorageKey, profile?.freelancerProfile?.cvFileName, profileId]);

  const setCvParseJobId = useCallback(
    (next: string | null) => {
      setCvParseJobIdState(next);
      writePersistedActiveJobId(cvParseStorageKey, next);
    },
    [cvParseStorageKey],
  );

  const getProficiencyLabel = (level: number) => {
    if (level >= 8) return t("proficiencyExpert");
    if (level >= 4) return t("proficiencyIntermediate");
    return t("proficiencyBeginner");
  };

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [pRes, sRes, portRes] = await Promise.all([
        profileApiRequest.getProfileDetail(profileId),
        profileApiRequest.getSkills(profileId),
        profileApiRequest.getPortfoliosList(profileId),
      ]);

      if (!pRes.success || !sRes.success || !portRes.success) {
        throw new Error(t("toast.loadFailed"));
      }

      setProfile(pRes.data);
      setSkills(sRes.data);
      setPortfolios(portRes.data);

      const fp = pRes.data.freelancerProfile;
      setForm({
        title: fp?.title ?? "",
        bio: pRes.data.bio ?? "",
        availabilityStatus: pRes.data.availabilityStatus,
        experience: joinValues(fp?.experience),
        education: joinValues(fp?.education),
        certifications: joinValues(fp?.certifications),
        languages: joinValues(fp?.languages),
      });

      try {
        const revRes = await profileRevisionApiRequest.getMine("FREELANCER");
        setProfileRevision(revRes.data.revision);
      } catch {
        setProfileRevision(null);
      }
    } catch (err) {
      setLoadError(getErrorMessage(err, t("toast.loadFailedRetry")));
    } finally {
      setIsLoading(false);
    }
  }, [profileId, t]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Restore any pending AI CV analysis draft saved in background while user was away
  useEffect(() => {
    if (
      !canViewCvAnalysis ||
      !profile?.freelancerProfile?.cvFileName ||
      cvUploadingFile ||
      cvParseJobId
    ) {
      return;
    }
    let active = true;
    profileApiRequest
      .getCvAnalysis(profileId)
      .then((res) => {
        if (active && res.data && !res.data.isStale) {
          setCvAnalysisDraft(res.data);
        }
      })
      .catch(() => {
        // 404 = no pending draft
      });
    return () => {
      active = false;
    };
  }, [
    canViewCvAnalysis,
    cvParseJobId,
    cvUploadingFile,
    profile?.freelancerProfile?.cvFileName,
    profileId,
  ]);

  // Auto-open CV review modal when arriving from the completion notification
  useEffect(() => {
    if (
      searchParams.get("reviewCv") !== "1" ||
      !cvAnalysisDraft ||
      cvAnalysisDraft.isStale
    ) {
      return;
    }
    setCvAnalysisDialogOpen(true);
    const params = new URLSearchParams(searchParams.toString());
    params.delete("reviewCv");
    router.replace(
      "/freelancer/profile" + (params.size ? `?${params.toString()}` : ""),
      { scroll: false },
    );
  }, [cvAnalysisDraft, router, searchParams]);

  // Skill autocomplete suggestions
  useEffect(() => {
    if (!skillDialogOpen || !isSkillMenuOpen || !canGetSkillSuggestions) return;
    let ignore = false;
    const timeout = setTimeout(async () => {
      try {
        const res = await profileApiRequest.searchSkillSuggestions(skillName.trim());
        if (!ignore && res.success) {
          setSkillOptions(res.data);
        }
      } catch {
        if (!ignore) setSkillOptions([]);
      }
    }, skillName.trim() ? 250 : 0);

    return () => {
      ignore = true;
      clearTimeout(timeout);
    };
  }, [isSkillMenuOpen, skillDialogOpen, skillName, canGetSkillSuggestions]);

  // Close skill menu on click outside
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (!skillPickerRef.current?.contains(e.target as Node)) {
        setIsSkillMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const availableSkillOptions = useMemo(
    () =>
      skillOptions.filter(
        (opt) => !skills.some((s) => s.skill.name.toLowerCase() === opt.name.toLowerCase()),
      ),
    [skillOptions, skills],
  );

  // Save professional info
  const handleSaveInfo = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile || !canUpdateProfile) return;
    if (!form.title.trim()) {
      toastError({ message: t("toast.requiredFields") });
      return;
    }

    setPendingAction("save-info");
    try {
      const res = await profileApiRequest.updateProfile(profileId, {
        displayName: profile.displayName ?? "Freelancer",
        title: form.title.trim(),
        bio: form.bio.trim() || null,
        availabilityStatus: form.availabilityStatus,
        experience: splitValues(form.experience),
        education: splitValues(form.education),
        certifications: splitValues(form.certifications),
        languages: splitValues(form.languages),
      });

      if (!res.success) throw new Error(t("toast.profileUpdateFailed"));
      setProfileRevision(res.data.revision);

      setProfile((prev) =>
        prev
          ? {
              ...prev,
              bio: form.bio.trim() || null,
              availabilityStatus: form.availabilityStatus,
              profileCompletionPercent: res.data.profileStrength,
              freelancerProfile: prev.freelancerProfile
                ? {
                    ...prev.freelancerProfile,
                    title: form.title.trim(),
                    experience: splitValues(form.experience),
                    education: splitValues(form.education),
                    certifications: splitValues(form.certifications),
                    languages: splitValues(form.languages),
                  }
                : prev.freelancerProfile,
            }
          : prev,
      );

      toastSuccess({ message: res.data.message || t("savedSuccess") });
    } catch (err) {
      toastError({ message: getErrorMessage(err, t("toast.profileUpdateFailedRetry")) });
    } finally {
      setPendingAction(null);
    }
  };

  // Skill Add & Delete
  const handleAddSkill = async (e: FormEvent) => {
    e.preventDefault();
    if (!canAddSkill) return;
    const name = skillName.trim();
    const level = Number(skillLevel);
    if (!name) {
      toastError({ message: t("toast.selectSkill") });
      return;
    }
    if (skills.some((s) => s.skill.name.toLowerCase() === name.toLowerCase())) {
      toastError({ message: t("toast.skillAlreadyAdded") });
      return;
    }

    setPendingAction("skill-add");
    try {
      const res = await profileApiRequest.addSkill(profileId, {
        skillName: name,
        proficiencyLevel: level,
      });
      if (!res.success) throw new Error(t("toast.addSkillFailed"));
      setSkills((prev) =>
        [...prev, res.data].sort((a, b) => a.skill.name.localeCompare(b.skill.name)),
      );
      setSkillName("");
      setSkillLevel("5");
      setSkillDialogOpen(false);
      toastSuccess({ message: t("toast.skillAdded") });
    } catch (err) {
      toastError({ message: getErrorMessage(err, t("toast.addSkillFailedRetry")) });
    } finally {
      setPendingAction(null);
    }
  };

  const handleDeleteSkill = async () => {
    if (!skillToDelete || !canDeleteSkill) return;
    setPendingAction("skill-delete");
    try {
      await profileApiRequest.deleteSkill(skillToDelete.id);
      setSkills((prev) => prev.filter((s) => s.id !== skillToDelete.id));
      setSkillToDelete(null);
      toastSuccess({ message: t("toast.skillRemoved") });
    } catch (err) {
      toastError({ message: getErrorMessage(err, t("toast.removeSkillFailed")) });
    } finally {
      setPendingAction(null);
    }
  };

  // Portfolio Add/Edit/Delete
  const openPortfolioModal = (item: PortfolioItemType | "new") => {
    if (item === "new" && !canAddPortfolio) return;
    if (item !== "new" && !canUpdatePortfolio) return;
    setPortfolioEditor(item);
    if (item === "new") {
      setPortfolioForm({
        title: "",
        description: "",
        technologies: "",
        projectUrl: "",
      });
    } else {
      setPortfolioForm({
        title: item.title,
        description: item.description ?? "",
        technologies: item.technologies.join(", "),
        projectUrl: item.projectUrl ?? "",
      });
    }
  };

  const handleSavePortfolio = async (e: FormEvent) => {
    e.preventDefault();
    if (!portfolioEditor || !portfolioForm.title.trim()) {
      toastError({ message: t("toast.portfolioTitleRequired") });
      return;
    }
    if (portfolioEditor === "new" && !canAddPortfolio) return;
    if (portfolioEditor !== "new" && !canUpdatePortfolio) return;

    const payload: UpdatePortfolioType = {
      title: portfolioForm.title.trim(),
      description: portfolioForm.description.trim() || null,
      technologies: splitValues(portfolioForm.technologies),
      projectUrl: portfolioForm.projectUrl.trim() || null,
    };

    setPendingAction("portfolio-save");
    try {
      if (portfolioEditor === "new") {
        const res = await profileApiRequest.addPortfolio(profileId, payload);
        if (!res.success) throw new Error(t("toast.createPortfolioFailed"));
        setPortfolios((prev) => [res.data, ...prev]);
        toastSuccess({ message: t("toast.portfolioCreated") });
      } else {
        const res = await profileApiRequest.updatePortfolio(portfolioEditor.id, payload);
        if (!res.success) throw new Error(t("toast.updatePortfolioFailed"));
        setPortfolios((prev) =>
          prev.map((p) => (p.id === portfolioEditor.id ? res.data : p)),
        );
        toastSuccess({ message: t("toast.portfolioUpdated") });
      }
      setPortfolioEditor(null);
    } catch (err) {
      toastError({ message: getErrorMessage(err, t("toast.savePortfolioFailed")) });
    } finally {
      setPendingAction(null);
    }
  };

  const handleDeletePortfolio = async () => {
    if (!portfolioToDelete || !canDeletePortfolio) return;
    setPendingAction("portfolio-delete");
    try {
      await profileApiRequest.deletePortfolio(portfolioToDelete.id);
      setPortfolios((prev) => prev.filter((p) => p.id !== portfolioToDelete.id));
      setPortfolioToDelete(null);
      toastSuccess({ message: t("toast.portfolioDeleted") });
    } catch (err) {
      toastError({ message: getErrorMessage(err, t("toast.deletePortfolioFailed")) });
    } finally {
      setPendingAction(null);
    }
  };

  const mapCvAnalyzeError = useCallback(
    (rawMessage?: string | null, status?: number): string => {
      const normalized = (rawMessage || "").toLowerCase();
      if (
        normalized.includes("cv_not_valid") ||
        normalized.includes("valid cv structure") ||
        normalized.includes("cấu trúc cv hợp lệ")
      ) {
        return t("aiAnalyzeNotValidCv");
      }
      if (status === 422 || normalized.includes("cv_text_empty") || normalized.includes("trích xuất văn bản")) {
        return t("aiAnalyzeTextEmpty");
      }
      if (
        normalized.includes("cv_encrypted") ||
        normalized.includes("password") ||
        normalized.includes("mật khẩu") ||
        normalized.includes("mã hoá")
      ) {
        return t("aiAnalyzeEncrypted");
      }
      if (
        normalized.includes("cv_file_invalid") ||
        normalized.includes("not a valid pdf") ||
        normalized.includes("magic bytes")
      ) {
        return t("aiAnalyzeInvalidPdf");
      }
      if (normalized.includes("cv_file_too_large") || normalized.includes("10 mb")) {
        return t("cvFileValidationError");
      }
      if (normalized.includes("ai_feature_disabled") || normalized.includes("disabled by an administrator")) {
        return t("aiAnalyzeDisabled");
      }
      if (status === 400) {
        return rawMessage || t("aiAnalyzeInvalidPdf");
      }
      return t("aiAnalyzeFailed");
    },
    [t],
  );

  // CV Actions (Background queue via ai.processing_jobs -> auto-persists PENDING CvAnalysis draft)
  const fetchReadyCvDraft = useCallback(
    async (openDialog: boolean, completedJobId?: string | null) => {
      for (let attempt = 0; attempt < 8; attempt++) {
        try {
          const res = await profileApiRequest.getCvAnalysis(
            profileId,
            completedJobId,
          );
          if (res.data && !res.data.isStale) {
            setCvAnalysisDraft(res.data);
            setCvError(null);
            setCvParseCompletedToken((n) => n + 1);
            setCvParseJobId(null);
            setCvParsePercent(null);
            if (openDialog) {
              setCvAnalysisDialogOpen(true);
            }
            return;
          }
        } catch {
          // Wait briefly for NestJS background watcher to finish saving the draft row
        }
        await new Promise((resolve) => setTimeout(resolve, 650));
      }
      setCvParseJobId(null);
      setCvParsePercent(null);
    },
    [profileId, setCvParseJobId],
  );

  const handleAnalyzeCv = async (options?: { force?: boolean }) => {
    if (!canAnalyzeCv || (!options?.force && cvParseJobId)) return;
    setCvError(null);
    setPendingAction("cv-analyze");
    try {
      const res = await profileApiRequest.analyzeCvAsync(profileId);
      if (res.data?.jobId) {
        writePersistedActiveJobId(cvParseStorageKey, res.data.jobId);
        setCvParseJobId(res.data.jobId);
      } else {
        const msg = t("aiAnalyzeFailed");
        setCvError(msg);
        toastError({ message: msg });
      }
    } catch (err) {
      let friendlyMsg: string;
      if (err instanceof ApiFail) {
        const detailMsg = err.response.error.details?.[0]?.message ?? err.message;
        friendlyMsg = mapCvAnalyzeError(detailMsg, err.status);
      } else {
        friendlyMsg = mapCvAnalyzeError(
          err instanceof Error ? err.message : undefined,
        );
      }
      setCvError(friendlyMsg);
      toastError({ message: friendlyMsg });
    } finally {
      setPendingAction(null);
    }
  };

  const handleUploadCv = async (file: File) => {
    if (!canUploadCv) return;
    setCvError(null);

    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");
    if (file.size === 0) {
      const msg = t("cvFileEmptyError");
      setCvError(msg);
      toastError({ message: msg });
      if (cvInputRef.current) cvInputRef.current.value = "";
      return;
    }
    if (!isPdf) {
      const msg = t("cvFileTypeError");
      setCvError(msg);
      toastError({ message: msg });
      if (cvInputRef.current) cvInputRef.current.value = "";
      return;
    }
    if (file.size > MAX_CV_SIZE) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      const msg = t("cvFileSizeError", { sizeMb });
      setCvError(msg);
      toastError({ message: msg });
      if (cvInputRef.current) cvInputRef.current.value = "";
      return;
    }

    const mode: "upload" | "replace" = profile?.freelancerProfile?.cvFileName
      ? "replace"
      : "upload";
    setPendingAction("cv-upload");
    setCvUploadingFile({ name: file.name, mode });

    let uploadedOk = false;
    try {
      const res = await profileApiRequest.uploadCv(profileId, file);
      const nextName = res.data.cvFileName || file.name;
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              freelancerProfile: prev.freelancerProfile
                ? {
                    ...prev.freelancerProfile,
                    cvFileName: nextName,
                  }
                : null,
            }
          : prev,
      );
      setCvLastUpdatedAt(new Date().toISOString());
      // Clear any previous analysis draft or in-flight parse job for the old CV
      setCvParseJobId(null);
      setCvParsePercent(null);
      setCvAnalysisDraft(null);
      setCvAnalysisDialogOpen(false);
      setCvError(null);
      uploadedOk = true;

      if (mode === "replace") {
        toastSuccess({
          message: canAnalyzeCv
            ? t("cvReplaceSuccessAnalyzing", { fileName: nextName })
            : t("cvReplaceSuccess", { fileName: nextName }),
        });
      } else {
        toastSuccess({
          message: canAnalyzeCv
            ? t("cvUploadSuccessAnalyzing")
            : t("cvUploadSuccess"),
        });
      }
    } catch (err) {
      const fallback =
        mode === "replace" ? t("cvReplaceFailed") : t("cvUploadFailed");
      const msg = getErrorMessage(err, fallback);
      setCvError(msg);
      toastError({ message: msg });
    } finally {
      if (cvInputRef.current) cvInputRef.current.value = "";
      setCvUploadingFile(null);
      setPendingAction(null);
    }

    // Auto-start background AI CV analysis for the newly uploaded/replaced CV
    if (uploadedOk && canAnalyzeCv) {
      void handleAnalyzeCv({ force: true });
    }
  };

  const handleDeleteCv = async () => {
    if (!canDeleteCv) return;
    setCvError(null);
    setPendingAction("cv-delete");
    try {
      await profileApiRequest.deleteCv(profileId);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              freelancerProfile: prev.freelancerProfile
                ? {
                    ...prev.freelancerProfile,
                    cvFileName: null,
                  }
                : null,
            }
          : prev,
      );
      setCvLastUpdatedAt(null);
      setCvToDelete(false);
      setCvParseJobId(null);
      setCvParsePercent(null);
      setCvAnalysisDraft(null);
      setCvAnalysisDialogOpen(false);
      toastSuccess({ message: t("cvDeleteSuccess") });
    } catch (err) {
      const msg = getErrorMessage(err, t("cvDeleteFailed"));
      setCvError(msg);
      toastError({ message: msg });
    } finally {
      setPendingAction(null);
    }
  };

  if (isLoading) {
    return <FreelancerProfessionalSkeleton label={t("loadingProfile")} />;
  }

  if (loadError || !profile) {
    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-8 text-center">
        <p className="text-sm font-medium text-destructive">{loadError}</p>
        <Button variant="outline" size="sm" onClick={() => void loadAll()} className="mt-4">
          <RefreshCw className="mr-2 size-4" /> {t("tryAgain")}
        </Button>
      </div>
    );
  }

  const completion = profile.profileCompletionPercent ?? 0;
  const freelancer = profile.freelancerProfile;
  const cvUploadedAtValue =
    cvLastUpdatedAt ??
    ((freelancer as { cvUploadedAt?: string | Date | null } | null)
      ?.cvUploadedAt ??
      null);

  return (
    <div className="space-y-6">
      {/* Top Summary Strip: Profile Status & Strength (single flat surface, no nested card) */}
      <div className="rounded-xl border border-border bg-card/30 p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#0069D3] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                Freelancer
              </span>
              <Badge variant="outline" className="border-border text-[11px]">
                {t(`availability.${profile.availabilityStatus}`)}
              </Badge>
            </div>
            <h2 className="truncate text-lg font-bold tracking-tight text-foreground sm:text-xl">
              {freelancer?.title || t("noTitle")}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t("professionalInfoHint")}
            </p>
          </div>

          {/* Profile Strength Meter */}
          <div className="w-full shrink-0 sm:w-64">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-medium text-foreground">
                <Sparkles className="size-3.5 text-[#0069D3]" />
                {t("profileStrength")}
              </span>
              <span className="font-semibold tabular-nums text-[#0069D3]">
                {completion}%
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-[#0069D3] transition-all duration-500"
                style={{ width: `${completion}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              {t("profileStrengthHint")}
            </p>
          </div>
        </div>
      </div>

      {/* Render ProfileReviewStatus as a top-level sibling — never nested inside the banner card */}
      {profileRevision && (
        <ProfileReviewStatus revision={profileRevision} profileStrength={completion} />
      )}

      {/* Grid: Main Info + CV / Skills / Portfolio */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Left Column: Professional Details Form & Portfolio */}
        <div className="min-w-0 space-y-6">
          <section className="rounded-xl border border-border bg-card/30 p-5 sm:p-6">
            <div className="flex items-center gap-2.5 border-b border-border/70 pb-4">
              <BriefcaseBusiness className="size-5 shrink-0 text-[#0069D3]" />
              <div>
                <h3 className="text-base font-semibold text-foreground">
                  {t("professionalInfo")}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {t("professionalInfoSubtitle")}
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveInfo} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="pro-title">{t("fieldProfessionalTitle")}</Label>
                  <Input
                    id="pro-title"
                    placeholder="e.g. Senior Fullstack Developer, UI/UX Designer"
                    value={form.title}
                    onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                    disabled={!canUpdateProfile}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pro-availability">{t("fieldAvailability")}</Label>
                  <Select
                    value={form.availabilityStatus}
                    disabled={!canUpdateProfile}
                    onValueChange={(val) =>
                      val && setForm((prev) => ({ ...prev, availabilityStatus: val as AvailabilityStatusType }))
                    }
                  >
                    <SelectTrigger id="pro-availability">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.values(AvailabilityStatus).map((status) => (
                        <SelectItem key={status} value={status}>
                          {t(`availability.${status}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pro-bio">{t("fieldBio")}</Label>
                <Textarea
                  id="pro-bio"
                  rows={4}
                  placeholder={t("bioPlaceholder")}
                  value={form.bio}
                  onChange={(e) => setForm((prev) => ({ ...prev, bio: e.target.value }))}
                  disabled={!canUpdateProfile}
                />
              </div>

              {/* Experience */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="pro-experience">{t("fieldExperience")}</Label>
                  <span className="text-[11px] text-muted-foreground">{t("hintOnePerLine")}</span>
                </div>
                <Textarea
                  id="pro-experience"
                  rows={3}
                  placeholder={t("experiencePlaceholder")}
                  value={form.experience}
                  onChange={(e) => setForm((prev) => ({ ...prev, experience: e.target.value }))}
                  disabled={!canUpdateProfile}
                />
              </div>

              {/* Education, Certifications, Languages */}
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="pro-education">{t("education")}</Label>
                  </div>
                  <Textarea
                    id="pro-education"
                    rows={3}
                    placeholder={t("educationPlaceholder")}
                    value={form.education}
                    onChange={(e) => setForm((prev) => ({ ...prev, education: e.target.value }))}
                    disabled={!canUpdateProfile}
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="pro-certs">{t("certifications")}</Label>
                  </div>
                  <Textarea
                    id="pro-certs"
                    rows={3}
                    placeholder="AWS Solutions Architect&#10;IELTS 7.5"
                    value={form.certifications}
                    onChange={(e) => setForm((prev) => ({ ...prev, certifications: e.target.value }))}
                    disabled={!canUpdateProfile}
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="pro-lang">{t("languages")}</Label>
                  </div>
                  <Textarea
                    id="pro-lang"
                    rows={3}
                    placeholder="Tiếng Việt (Bản xứ)&#10;Tiếng Anh (Thành thạo)"
                    value={form.languages}
                    onChange={(e) => setForm((prev) => ({ ...prev, languages: e.target.value }))}
                    disabled={!canUpdateProfile}
                  />
                </div>
              </div>

              {canUpdateProfile && (
                <div className="pt-2 flex justify-end">
                  <Button
                    type="submit"
                    disabled={pendingAction === "save-info"}
                    className="bg-[#0069D3] text-white hover:bg-[#0058b3]"
                  >
                    {pendingAction === "save-info" ? (
                      <Loader2 className="mr-1.5 size-4 animate-spin" />
                    ) : (
                      <Save className="mr-1.5 size-4" />
                    )}
                    {t("saveProfessionalInfo")}
                  </Button>
                </div>
              )}
            </form>
          </section>

          {/* Portfolio Management */}
          <section className="rounded-xl border border-border bg-card/30 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 border-b border-border/70 pb-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <Award className="size-5 shrink-0 text-[#0069D3]" />
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-foreground">
                    {t("portfolioTitle")} ({portfolios.length})
                  </h3>
                  <p className="text-xs text-muted-foreground">{t("portfolioDescription")}</p>
                </div>
              </div>
              {canAddPortfolio && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openPortfolioModal("new")}
                  className="shrink-0 gap-1 border-[#0069D3]/30 text-[#0069D3] hover:bg-[#0069D3]/10"
                >
                  <Plus className="size-3.5" />
                  {t("addPortfolio")}
                </Button>
              )}
            </div>

            {portfolios.length === 0 ? (
              <div className="py-10 text-center">
                <BriefcaseBusiness className="mx-auto size-8 text-muted-foreground/40" />
                <p className="mt-2 text-sm font-medium text-foreground">{t("noPortfolioTitle")}</p>
                <p className="mt-1 text-xs text-muted-foreground">{t("noPortfolioOwner")}</p>
              </div>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {portfolios.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-lg bg-muted/40 p-4 transition-colors hover:bg-muted/60"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-semibold text-sm text-foreground line-clamp-1">
                          {item.title}
                        </h4>
                        {item.projectUrl && (
                          <a
                            href={item.projectUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs text-[#0069D3] hover:underline shrink-0"
                          >
                            <ExternalLink className="size-3.5" />
                          </a>
                        )}
                      </div>
                      {item.description && (
                        <p className="mt-1.5 text-xs text-muted-foreground line-clamp-2">
                          {item.description}
                        </p>
                      )}
                      {item.technologies.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1">
                          {item.technologies.slice(0, 4).map((tech) => (
                            <span
                              key={tech}
                              className="rounded-md bg-background/80 px-2 py-0.5 text-[10px] text-muted-foreground font-medium"
                            >
                              {tech}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {(canUpdatePortfolio || canDeletePortfolio) && (
                      <div className="mt-3 flex items-center justify-end gap-1 pt-2">
                        {canUpdatePortfolio && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs"
                            onClick={() => openPortfolioModal(item)}
                          >
                            <Pencil className="mr-1 size-3" />
                            {t("edit")}
                          </Button>
                        )}
                        {canDeletePortfolio && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                            onClick={() => setPortfolioToDelete(item)}
                          >
                            <Trash2 className="size-3" />
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: CV & Skills */}
        <div className="min-w-0 space-y-6">
          {/* CV Section — single flat card, zero nested bordered boxes */}
          <section className="rounded-xl border border-border bg-card/30 p-5">
            <div className="flex items-start justify-between gap-2 border-b border-border/70 pb-3.5">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="size-4 shrink-0 text-[#0069D3]" />
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-foreground">{t("cvSectionTitle")}</h3>
                  <p className="text-[11px] text-muted-foreground">{t("uploadCvHint")}</p>
                </div>
              </div>
              {pendingAction === "cv-upload" ? (
                <Badge
                  variant="outline"
                  className="shrink-0 gap-1 border-[#0069D3]/40 bg-[#0069D3]/10 text-[10px] font-semibold text-[#0069D3]"
                >
                  <Loader2 className="size-2.5 animate-spin" />
                  {cvUploadingFile?.mode === "replace"
                    ? t("cvStatusReplacing")
                    : t("cvStatusUploading")}
                </Badge>
              ) : pendingAction === "cv-delete" ? (
                <Badge
                  variant="outline"
                  className="shrink-0 gap-1 border-destructive/40 bg-destructive/10 text-[10px] font-semibold text-destructive"
                >
                  <Loader2 className="size-2.5 animate-spin" />
                  {t("cvStatusDeleting")}
                </Badge>
              ) : pendingAction === "cv-analyze" || cvParseJobId ? (
                <Badge
                  variant="outline"
                  className="shrink-0 gap-1 border-[#0069D3]/40 bg-[#0069D3]/10 text-[10px] font-semibold text-[#0069D3]"
                >
                  <Loader2 className="size-2.5 animate-spin" />
                  {cvParsePercent !== null
                    ? `${t("cvStatusAnalyzing")} ${cvParsePercent}%`
                    : t("cvStatusAnalyzing")}
                </Badge>
              ) : cvAnalysisDraft && canViewCvAnalysis ? (
                <Badge
                  variant="outline"
                  className={
                    cvAnalysisDraft.isStale
                      ? "shrink-0 gap-1 border-amber-500/40 bg-amber-500/10 text-[10px] font-semibold text-amber-700 dark:text-amber-300"
                      : "shrink-0 gap-1 border-emerald-500/40 bg-emerald-500/10 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300"
                  }
                >
                  <Sparkles className="size-2.5" />
                  {cvAnalysisDraft.isStale
                    ? t("cvStatusDraftOutdated")
                    : t("cvStatusDraftReady")}
                </Badge>
              ) : freelancer?.cvFileName ? (
                <Badge
                  variant="outline"
                  className="shrink-0 gap-1 border-emerald-500/40 bg-emerald-500/10 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300"
                >
                  <CheckCircle2 className="size-2.5" />
                  {t("cvStatusActive")}
                </Badge>
              ) : null}
            </div>

            <div className="mt-4 space-y-3">
              {/* Inline Uploading / Replacing Notice (borderless soft tint) */}
              {cvUploadingFile && (
                <div className="flex items-center gap-2.5 rounded-lg bg-[#0069D3]/10 px-3 py-2 text-xs text-foreground">
                  <Loader2 className="size-3.5 shrink-0 animate-spin text-[#0069D3]" />
                  <span className="truncate font-medium">
                    {cvUploadingFile.mode === "replace"
                      ? t("cvReplacingNotice", { fileName: cvUploadingFile.name })
                      : t("cvUploadingNotice", { fileName: cvUploadingFile.name })}
                  </span>
                </div>
              )}

              {/* Inline Persistent Error Notice (borderless soft tint) */}
              {cvError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2.5 text-xs text-destructive"
                >
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="leading-relaxed font-medium">{cvError}</p>
                    {freelancer?.cvFileName &&
                      canAnalyzeCv &&
                      !cvParseJobId &&
                      pendingAction !== "cv-upload" && (
                        <button
                          type="button"
                          onClick={() => void handleAnalyzeCv()}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold underline underline-offset-2 hover:opacity-80 cursor-pointer"
                        >
                          <RefreshCw className="size-3" />
                          {t("tryAgain")}
                        </button>
                      )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setCvError(null)}
                    aria-label={t("cvDismissNotice")}
                    className="shrink-0 rounded p-0.5 text-destructive/70 hover:bg-destructive/15 hover:text-destructive cursor-pointer"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              )}

              {freelancer?.cvFileName ? (
                <div className="space-y-3">
                  {/* Flat file summary row (no nested card border) */}
                  <div className="flex items-start gap-3 rounded-lg bg-muted/40 p-3">
                    <div className="rounded-md bg-[#0069D3]/10 p-2 text-[#0069D3] shrink-0">
                      <FileText className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      {canDownloadCv ? (
                        <a
                          href={`/api/backend/profiles/${profileId}/cv/file?disposition=inline`}
                          target="_blank"
                          rel="noreferrer"
                          className="block truncate text-xs font-semibold text-foreground hover:text-[#0069D3] hover:underline"
                          title={freelancer.cvFileName}
                        >
                          {freelancer.cvFileName}
                        </a>
                      ) : (
                        <p
                          className="truncate text-xs font-semibold text-foreground"
                          title={freelancer.cvFileName}
                        >
                          {freelancer.cvFileName}
                        </p>
                      )}
                      <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                        {t("cvAvailableNotice")}
                      </p>
                      {cvUploadedAtValue && (
                        <p className="mt-1 text-[10px] text-muted-foreground/80">
                          {t("cvUploadedAt", {
                            date: new Date(cvUploadedAtValue).toLocaleString(),
                          })}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* AI Draft Ready / Outdated notice (flat tinted strip, no nested border) */}
                  {cvAnalysisDraft && canViewCvAnalysis && !cvParseJobId && (
                    <div
                      className={`rounded-lg p-3 space-y-2 ${
                        cvAnalysisDraft.isStale
                          ? "bg-amber-500/10"
                          : "bg-[#0069D3]/8"
                      }`}
                    >
                      <p className="text-[11px] leading-relaxed text-muted-foreground">
                        {cvAnalysisDraft.isStale
                          ? t("cvDraftOutdatedHint")
                          : t("cvDraftReadyHint")}
                      </p>
                      {!cvAnalysisDraft.isStale && (
                        <Button
                          type="button"
                          size="sm"
                          className="w-full bg-[#0069D3] text-xs font-semibold text-white hover:bg-[#005bb8]"
                          onClick={() => setCvAnalysisDialogOpen(true)}
                          disabled={pendingAction === "cv-upload" || pendingAction === "cv-delete"}
                        >
                          <Sparkles className="mr-1.5 size-3.5" />
                          {t("reviewCvDraft")}
                        </Button>
                      )}
                    </div>
                  )}

                  {canAnalyzeCv && (
                    <Button
                      type="button"
                      size="sm"
                      variant={
                        cvAnalysisDraft && !cvAnalysisDraft.isStale && !cvParseJobId
                          ? "outline"
                          : "default"
                      }
                      className={
                        cvAnalysisDraft && !cvAnalysisDraft.isStale && !cvParseJobId
                          ? "w-full border-[#0069D3]/40 text-xs font-semibold text-[#0069D3] hover:bg-[#0069D3]/5"
                          : "w-full bg-[#0069D3] text-xs font-semibold text-white hover:bg-[#005bb8]"
                      }
                      onClick={() => void handleAnalyzeCv()}
                      disabled={
                        pendingAction === "cv-analyze" ||
                        pendingAction === "cv-upload" ||
                        pendingAction === "cv-delete" ||
                        Boolean(cvParseJobId)
                      }
                    >
                      {pendingAction === "cv-analyze" || cvParseJobId ? (
                        <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="mr-1.5 size-3.5" />
                      )}
                      {pendingAction === "cv-analyze" || cvParseJobId
                        ? cvParsePercent !== null
                          ? `${t("analyzingCv")} (${cvParsePercent}%)`
                          : t("analyzingCv")
                        : cvAnalysisDraft
                          ? t("reAnalyzeCv")
                          : t("analyzeCv")}
                    </Button>
                  )}

                  {cvParseJobId && (
                    <MatchingProgressBar
                      variant="inline"
                      jobId={cvParseJobId}
                      completedToken={cvParseCompletedToken}
                      onProgressChange={(pct) => setCvParsePercent(pct)}
                      onJobReady={() => {
                        void fetchReadyCvDraft(true, cvParseJobId);
                      }}
                      onJobFailed={(lastError) => {
                        const msg = mapCvAnalyzeError(lastError);
                        setCvError(msg);
                        setCvParseJobId(null);
                        setCvParsePercent(null);
                        toastError({ message: msg });
                      }}
                      onPollError={(msg) => {
                        const errText = msg || t("aiAnalyzeFailed");
                        setCvError(errText);
                        setCvParseJobId(null);
                        setCvParsePercent(null);
                        toastError({ message: errText });
                      }}
                      onClose={() => {
                        setCvParseJobId(null);
                        setCvParsePercent(null);
                      }}
                    />
                  )}

                  {/* View & Download Row */}
                  {canDownloadCv && (
                    <div className="flex items-center gap-2 pt-0.5">
                      <Button
                        variant="outline"
                        size="sm"
                        asChild
                        className="flex-1 text-xs"
                      >
                        <a
                          href={`/api/backend/profiles/${profileId}/cv/file?disposition=inline`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <Eye className="mr-1.5 size-3.5" />
                          {t("viewCv")}
                        </a>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        asChild
                        className="flex-1 text-xs"
                      >
                        <a
                          href={`/api/backend/profiles/${profileId}/cv/file`}
                          download={freelancer.cvFileName}
                        >
                          <Download className="mr-1.5 size-3.5" />
                          {t("downloadCv")}
                        </a>
                      </Button>
                    </div>
                  )}

                  {/* Replace & Delete Row */}
                  {(canUploadCv || canDeleteCv) && (
                    <div className="flex items-center gap-2">
                      {canUploadCv && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="flex-1 text-xs"
                          disabled={
                            pendingAction === "cv-upload" ||
                            pendingAction === "cv-delete" ||
                            pendingAction === "cv-analyze" ||
                            Boolean(cvParseJobId)
                          }
                          onClick={() => cvInputRef.current?.click()}
                        >
                          {pendingAction === "cv-upload" ? (
                            <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                          ) : (
                            <Upload className="mr-1.5 size-3.5" />
                          )}
                          {pendingAction === "cv-upload"
                            ? t("cvStatusReplacing")
                            : t("replaceCv")}
                        </Button>
                      )}
                      {canDeleteCv && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="shrink-0 px-2.5 text-xs text-destructive hover:bg-destructive/10"
                          onClick={() => setCvToDelete(true)}
                          disabled={
                            pendingAction === "cv-delete" ||
                            pendingAction === "cv-upload" ||
                            pendingAction === "cv-analyze" ||
                            Boolean(cvParseJobId)
                          }
                          aria-label={t("deleteCv")}
                        >
                          {pendingAction === "cv-delete" ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="size-3.5" />
                          )}
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-border/80 bg-muted/20 p-5 text-center">
                  <FileText className="mx-auto size-7 text-muted-foreground/40" />
                  <p className="mt-1.5 text-xs text-muted-foreground">{t("noCvUploaded")}</p>
                  {canUploadCv && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-3 text-xs"
                      onClick={() => cvInputRef.current?.click()}
                      disabled={pendingAction === "cv-upload"}
                    >
                      {pendingAction === "cv-upload" ? (
                        <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                      ) : (
                        <Upload className="mr-1.5 size-3.5" />
                      )}
                      {pendingAction === "cv-upload" ? t("cvStatusUploading") : t("uploadCv")}
                    </Button>
                  )}
                </div>
              )}

              {/* Hidden file input */}
              <input
                ref={cvInputRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleUploadCv(file);
                }}
              />
            </div>
          </section>

          {/* Skills Section */}
          <section className="rounded-xl border border-border bg-card/30 p-5">
            <div className="flex items-center justify-between gap-2 border-b border-border/70 pb-3.5">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  {t("skillsTitle")} ({skills.length})
                </h3>
                <p className="text-[11px] text-muted-foreground">{t("skillsDescription")}</p>
              </div>
              {canAddSkill && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setSkillDialogOpen(true)}
                  className="h-8 gap-1 text-xs border-[#0069D3]/30 text-[#0069D3] hover:bg-[#0069D3]/10"
                >
                  <Plus className="size-3.5" />
                  {t("addSkill")}
                </Button>
              )}
            </div>

            {skills.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                {t("noSkillsOwner")}
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-border/60">
                {skills.map((s) => (
                  <li key={s.id} className="py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="truncate text-xs font-semibold text-foreground">
                            {s.skill.name}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {s.proficiencyLevel}/10 · {getProficiencyLabel(s.proficiencyLevel)}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-[#0069D3]"
                            style={{ width: `${s.proficiencyLevel * 10}%` }}
                          />
                        </div>
                      </div>
                      {canDeleteSkill && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-muted-foreground hover:text-destructive shrink-0"
                          onClick={() => setSkillToDelete(s)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Dialog: Add Skill */}
      <Dialog
        open={skillDialogOpen}
        onOpenChange={(open) => {
          setSkillDialogOpen(open);
          if (!open) {
            setSkillOptions([]);
            setIsSkillMenuOpen(false);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("addSkillTitle")}</DialogTitle>
            <DialogDescription>{t("addSkillDescription")}</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddSkill} className="space-y-4">
            <div className="relative space-y-1.5" ref={skillPickerRef}>
              <Label htmlFor="skill-input">{t("fieldSkillName")}</Label>
              <Input
                id="skill-input"
                autoComplete="off"
                placeholder={t("skillSearchPlaceholder")}
                value={skillName}
                onChange={(e) => {
                  setSkillName(e.target.value);
                  setIsSkillMenuOpen(true);
                }}
                onFocus={() => setIsSkillMenuOpen(true)}
              />
              {isSkillMenuOpen && (availableSkillOptions.length > 0 || skillName.trim().length > 0) && (
                <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-48 overflow-y-auto rounded-xl border border-border bg-popover p-1 shadow-lg">
                  {availableSkillOptions.length > 0 ? (
                    availableSkillOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className="w-full rounded-lg px-3 py-1.5 text-left text-xs text-foreground hover:bg-[#D0E1F8]/30 dark:hover:bg-zinc-800"
                        onClick={() => {
                          setSkillName(opt.name);
                          setIsSkillMenuOpen(false);
                        }}
                      >
                        {opt.name}
                      </button>
                    ))
                  ) : (
                    <p className="px-3 py-2 text-xs text-muted-foreground">
                      {t("noCatalogSkillMatch")}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="skill-prof">{t("fieldProficiency")}</Label>
              <Select value={skillLevel} onValueChange={(val) => val && setSkillLevel(val)}>
                <SelectTrigger id="skill-prof">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 10 }, (_, i) => i + 1).map((lvl) => (
                    <SelectItem key={lvl} value={String(lvl)}>
                      {lvl}/10 · {getProficiencyLabel(lvl)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSkillDialogOpen(false)}>
                {t("cancel")}
              </Button>
              <Button
                type="submit"
                disabled={pendingAction === "skill-add"}
                className="bg-[#0069D3] text-white hover:bg-[#0058b3]"
              >
                {pendingAction === "skill-add" ? (
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                ) : (
                  <Plus className="mr-1.5 size-4" />
                )}
                {t("saveSkill")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog: Delete Skill */}
      <AlertDialog
        open={skillToDelete !== null}
        onOpenChange={(open) => !open && setSkillToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteSkillTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteSkillDescription", { name: skillToDelete?.skill.name ?? "" })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleDeleteSkill()}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {t("confirmDelete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog: Add/Edit Portfolio */}
      <Dialog
        open={portfolioEditor !== null}
        onOpenChange={(open) => !open && setPortfolioEditor(null)}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {portfolioEditor === "new" ? t("addPortfolioTitle") : t("editPortfolioTitle")}
            </DialogTitle>
            <DialogDescription>{t("portfolioFormDescription")}</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSavePortfolio} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="pf-title">{t("fieldProjectTitle")}</Label>
              <Input
                id="pf-title"
                value={portfolioForm.title}
                onChange={(e) => setPortfolioForm((prev) => ({ ...prev, title: e.target.value }))}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pf-desc">{t("fieldDescription")}</Label>
              <Textarea
                id="pf-desc"
                rows={3}
                value={portfolioForm.description}
                onChange={(e) => setPortfolioForm((prev) => ({ ...prev, description: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="pf-tech">{t("fieldTechnologies")}</Label>
                <span className="text-[11px] text-muted-foreground">{t("hintTechnologies")}</span>
              </div>
              <Input
                id="pf-tech"
                placeholder={t("technologiesPlaceholder")}
                value={portfolioForm.technologies}
                onChange={(e) => setPortfolioForm((prev) => ({ ...prev, technologies: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pf-url">{t("fieldProjectUrl")}</Label>
              <Input
                id="pf-url"
                placeholder={t("projectUrlPlaceholder")}
                value={portfolioForm.projectUrl}
                onChange={(e) => setPortfolioForm((prev) => ({ ...prev, projectUrl: e.target.value }))}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPortfolioEditor(null)}>
                {t("cancel")}
              </Button>
              <Button
                type="submit"
                disabled={pendingAction === "portfolio-save"}
                className="bg-[#0069D3] text-white hover:bg-[#0058b3]"
              >
                {pendingAction === "portfolio-save" && (
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                )}
                {t("saveChanges")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog: Delete Portfolio */}
      <AlertDialog
        open={portfolioToDelete !== null}
        onOpenChange={(open) => !open && setPortfolioToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deletePortfolioTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deletePortfolioDescription", { title: portfolioToDelete?.title ?? "" })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleDeletePortfolio()}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {t("confirmDelete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog: Delete CV */}
      <AlertDialog
        open={cvToDelete}
        onOpenChange={(next) => {
          if (pendingAction !== "cv-delete") setCvToDelete(next);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteCvConfirm")}</AlertDialogTitle>
            <AlertDialogDescription>{t("deleteCvDesc")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pendingAction === "cv-delete"}>
              {t("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={pendingAction === "cv-delete"}
              onClick={(e) => {
                e.preventDefault();
                void handleDeleteCv();
              }}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {pendingAction === "cv-delete" && (
                <Loader2 className="mr-1.5 size-4 animate-spin" />
              )}
              {pendingAction === "cv-delete" ? t("cvDeletingNotice") : t("deleteCv")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog: AI CV Analysis & Review */}
      {cvAnalysisDraft && canViewCvAnalysis && (
        <CvAnalysisDialog
          profileId={profileId}
          draft={cvAnalysisDraft}
          open={cvAnalysisDialogOpen}
          onOpenChange={setCvAnalysisDialogOpen}
          onConfirmed={() => {
            setCvAnalysisDraft(null);
            setCvError(null);
            void loadAll();
          }}
          onDiscarded={() => {
            setCvAnalysisDraft(null);
          }}
        />
      )}
    </div>
  );
}
