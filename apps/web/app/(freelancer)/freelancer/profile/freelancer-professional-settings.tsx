"use client";

import { useTranslations } from "next-intl";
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
import { Save } from "lucide-react";

import { FreelancerProfessionalSkeleton } from "@/components/profile/profile-skeletons";
import { profileApiRequest } from "@/apiRequests/profile";
import { profileRevisionApiRequest } from "@/apiRequests/profile-revision";
import { useActionPermission } from "@/hooks/use-action-permission";
import { ProfileReviewStatus } from "@/components/profile-review-status";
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

  // CV Actions
  const handleAnalyzeCv = async () => {
    if (!canAnalyzeCv) return;
    setPendingAction("cv-analyze");
    try {
      const res = await profileApiRequest.analyzeCv(profileId);
      if (res.data?.analysis) {
        setCvAnalysisDraft(res.data.analysis);
        setCvAnalysisDialogOpen(true);
      } else {
        toastError({
          message: t("aiAnalyzeEmpty"),
        });
      }
    } catch (err) {
      if (err instanceof ApiFail) {
        if (err.status === 422) {
          toastError({ message: t("aiAnalyzeTextEmpty") });
          return;
        }
        if (err.status === 400) {
          toastError({ message: t("aiAnalyzeEncrypted") });
          return;
        }
        if (err.status >= 500) {
          toastError({ message: t("aiAnalyzeFailed") });
          return;
        }
      }
      toastError({
        message: getErrorMessage(err, t("aiAnalyzeFailed")),
      });
    } finally {
      setPendingAction(null);
    }
  };

  const handleUploadCv = async (file: File) => {
    if (!canUploadCv) return;
    if (file.type !== "application/pdf" || file.size > MAX_CV_SIZE) {
      toastError({ message: t("cvFileValidationError") });
      return;
    }
    setPendingAction("cv-upload");
    try {
      const res = await profileApiRequest.uploadCv(profileId, file);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              freelancerProfile: prev.freelancerProfile
                ? { ...prev.freelancerProfile, cvFileName: res.data.cvFileName }
                : null,
            }
          : prev,
      );
      if (cvInputRef.current) cvInputRef.current.value = "";
      toastSuccess({ message: t("cvUploadSuccess") });

      // Tự động kích hoạt phân tích CV bằng AI nếu có quyền
      if (canAnalyzeCv) {
        void handleAnalyzeCv();
      }
    } catch (err) {
      toastError({ message: getErrorMessage(err, t("cvUploadFailed")) });
    } finally {
      setPendingAction(null);
    }
  };

  const handleDeleteCv = async () => {
    if (!canDeleteCv) return;
    setPendingAction("cv-delete");
    try {
      await profileApiRequest.deleteCv(profileId);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              freelancerProfile: prev.freelancerProfile
                ? { ...prev.freelancerProfile, cvFileName: null }
                : null,
            }
          : prev,
      );
      setCvToDelete(false);
      setCvAnalysisDraft(null);
      setCvAnalysisDialogOpen(false);
      toastSuccess({ message: t("cvDeleteSuccess") });
    } catch (err) {
      toastError({ message: getErrorMessage(err, t("cvDeleteFailed")) });
    } finally {
      setPendingAction(null);
    }
  };

  if (isLoading) {
    return <FreelancerProfessionalSkeleton label={t("loadingProfile")} />;
  }

  if (loadError || !profile) {
    return (
      <div className="rounded-none border border-destructive/30 bg-destructive/5 p-8 text-center">
        <p className="text-sm font-medium text-destructive">{loadError}</p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void loadAll()}
          className="mt-4 h-9 rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
        >
          <RefreshCw className="mr-2 size-4" /> {t("tryAgain")}
        </Button>
      </div>
    );
  }

  const completion = profile.profileCompletionPercent ?? 0;
  const freelancer = profile.freelancerProfile;

  return (
    <div className="space-y-8">
      {/* Top Banner Card: Profile Status & Strength */}
      <div className="relative overflow-hidden rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-6 dark:border-white/10 dark:bg-[#121416]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-none bg-[#0069d3] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-white dark:bg-[#388efa] dark:text-[#090a0c]">
                Freelancer
              </span>
              <Badge
                variant="outline"
                className="rounded-none border-[#090a0c]/15 bg-[#ffffff] font-mono text-[10px] uppercase tracking-[0.06em] dark:border-white/12 dark:bg-[#1a1d21]"
              >
                {t(`availability.${profile.availabilityStatus}`)}
              </Badge>
            </div>
            <h2 className="mt-2.5 text-xl font-semibold tracking-tight text-[#090a0c] dark:text-[#f0f2f5] sm:text-2xl">
              {freelancer?.title || t("noTitle")}
            </h2>
            <p className="mt-1 text-xs text-[#686c72] dark:text-[#9a9fa5]">
              {t("professionalInfoHint")}
            </p>
          </div>
        </div>

        {/* Profile Strength Bar */}
        <div className="mt-5 border-t border-[#090a0c]/10 pt-4 dark:border-white/10">
          <div className="flex items-center justify-between font-mono text-[11px]">
            <span className="flex items-center gap-1.5 font-medium uppercase tracking-[0.06em] text-[#090a0c] dark:text-[#f0f2f5]">
              <Sparkles className="size-3.5 text-[#0069d3] dark:text-[#388efa]" />
              {t("profileStrength")}: <span className="tabular-nums">{completion}%</span>
            </span>
            <span className="text-[#686c72] dark:text-[#9a9fa5]">{t("profileStrengthHint")}</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-none bg-[#ffffff] dark:bg-[#1a1d21]">
            <div
              className="h-full rounded-none bg-[#0069d3] transition-all duration-500 dark:bg-[#388efa]"
              style={{ width: `${completion}%` }}
            />
          </div>
        </div>

        {profileRevision && (
          <div className="mt-4">
            <ProfileReviewStatus revision={profileRevision} profileStrength={completion} />
          </div>
        )}
      </div>

      {/* Grid: Main Info + CV / Skills / Portfolio */}
      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        {/* Left Column: Professional Details Form */}
        <div className="space-y-6">
          <section className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-6 dark:border-white/10 dark:bg-[#121416]">
            <div className="flex items-center gap-2.5 border-b border-[#090a0c]/12 pb-4 dark:border-white/10">
              <BriefcaseBusiness className="size-4 text-[#0069d3] dark:text-[#388efa]" />
              <div>
                <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
                  {t("professionalInfo")}
                </h3>
                <p className="mt-0.5 text-xs text-[#686c72] dark:text-[#9a9fa5]">
                  {t("professionalInfoSubtitle")}
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveInfo} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="pro-title" className="font-mono text-[11px] uppercase tracking-[0.06em]">
                    {t("fieldProfessionalTitle")}
                  </Label>
                  <Input
                    id="pro-title"
                    className="h-10 rounded-none border-[#090a0c]/15 bg-[#f4f5f7] shadow-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21] dark:focus-visible:border-[#388efa]"
                    placeholder="e.g. Senior Fullstack Developer, UI/UX Designer"
                    value={form.title}
                    onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                    disabled={!canUpdateProfile}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pro-availability" className="font-mono text-[11px] uppercase tracking-[0.06em]">
                    {t("fieldAvailability")}
                  </Label>
                  <Select
                    value={form.availabilityStatus}
                    disabled={!canUpdateProfile}
                    onValueChange={(val) =>
                      val && setForm((prev) => ({ ...prev, availabilityStatus: val as AvailabilityStatusType }))
                    }
                  >
                    <SelectTrigger id="pro-availability" className="h-10 rounded-none border-[#090a0c]/15 bg-[#f4f5f7] dark:border-white/12 dark:bg-[#1a1d21]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
                      {Object.values(AvailabilityStatus).map((status) => (
                        <SelectItem key={status} value={status} className="rounded-none">
                          {t(`availability.${status}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pro-bio" className="font-mono text-[11px] uppercase tracking-[0.06em]">
                  {t("fieldBio")}
                </Label>
                <Textarea
                  id="pro-bio"
                  rows={4}
                  className="rounded-none border-[#090a0c]/15 bg-[#f4f5f7] shadow-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21] dark:focus-visible:border-[#388efa]"
                  placeholder={t("bioPlaceholder")}
                  value={form.bio}
                  onChange={(e) => setForm((prev) => ({ ...prev, bio: e.target.value }))}
                  disabled={!canUpdateProfile}
                />
              </div>

              {/* Experience */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="pro-experience" className="font-mono text-[11px] uppercase tracking-[0.06em]">
                    {t("fieldExperience")}
                  </Label>
                  <span className="font-mono text-[10px] uppercase tracking-[0.04em] text-[#686c72] dark:text-[#9a9fa5]">
                    {t("hintOnePerLine")}
                  </span>
                </div>
                <Textarea
                  id="pro-experience"
                  rows={3}
                  className="rounded-none border-[#090a0c]/15 bg-[#f4f5f7] shadow-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21] dark:focus-visible:border-[#388efa]"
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
                    <Label htmlFor="pro-education" className="font-mono text-[11px] uppercase tracking-[0.06em]">
                      {t("education")}
                    </Label>
                  </div>
                  <Textarea
                    id="pro-education"
                    rows={3}
                    className="rounded-none border-[#090a0c]/15 bg-[#f4f5f7] shadow-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21] dark:focus-visible:border-[#388efa]"
                    placeholder={t("educationPlaceholder")}
                    value={form.education}
                    onChange={(e) => setForm((prev) => ({ ...prev, education: e.target.value }))}
                    disabled={!canUpdateProfile}
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="pro-certs" className="font-mono text-[11px] uppercase tracking-[0.06em]">
                      {t("certifications")}
                    </Label>
                  </div>
                  <Textarea
                    id="pro-certs"
                    rows={3}
                    className="rounded-none border-[#090a0c]/15 bg-[#f4f5f7] shadow-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21] dark:focus-visible:border-[#388efa]"
                    placeholder="AWS Solutions Architect&#10;IELTS 7.5"
                    value={form.certifications}
                    onChange={(e) => setForm((prev) => ({ ...prev, certifications: e.target.value }))}
                    disabled={!canUpdateProfile}
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="pro-lang" className="font-mono text-[11px] uppercase tracking-[0.06em]">
                      {t("languages")}
                    </Label>
                  </div>
                  <Textarea
                    id="pro-lang"
                    rows={3}
                    className="rounded-none border-[#090a0c]/15 bg-[#f4f5f7] shadow-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21] dark:focus-visible:border-[#388efa]"
                    placeholder="Tiếng Việt (Bản xứ)&#10;Tiếng Anh (Thành thạo)"
                    value={form.languages}
                    onChange={(e) => setForm((prev) => ({ ...prev, languages: e.target.value }))}
                    disabled={!canUpdateProfile}
                  />
                </div>
              </div>

              {canUpdateProfile && (
                <div className="flex justify-end pt-2">
                  <Button
                    type="submit"
                    disabled={pendingAction === "save-info"}
                    className="h-10 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] px-5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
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
          <section className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-6 dark:border-white/10 dark:bg-[#121416]">
            <div className="flex items-center justify-between border-b border-[#090a0c]/12 pb-4 dark:border-white/10">
              <div className="flex items-center gap-2.5">
                <Award className="size-4 text-[#0069d3] dark:text-[#388efa]" />
                <div>
                  <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
                    {t("portfolioTitle")} ({portfolios.length})
                  </h3>
                  <p className="mt-0.5 text-xs text-[#686c72] dark:text-[#9a9fa5]">{t("portfolioDescription")}</p>
                </div>
              </div>
              {canAddPortfolio && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openPortfolioModal("new")}
                  className="h-8 cursor-pointer gap-1.5 rounded-none border-[#0069d3]/40 bg-transparent font-mono text-[11px] uppercase tracking-[0.06em] text-[#0069d3] hover:bg-[#0069d3]/10 dark:border-[#388efa]/40 dark:text-[#388efa]"
                >
                  <Plus className="size-3.5" />
                  {t("addPortfolio")}
                </Button>
              )}
            </div>

            {portfolios.length === 0 ? (
              <div className="py-10 text-center">
                <BriefcaseBusiness className="mx-auto size-8 text-[#686c72]/40 dark:text-[#9a9fa5]/40" />
                <p className="mt-2 text-sm font-medium text-[#090a0c] dark:text-[#f0f2f5]">{t("noPortfolioTitle")}</p>
                <p className="mt-1 text-xs text-[#686c72] dark:text-[#9a9fa5]">{t("noPortfolioOwner")}</p>
              </div>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {portfolios.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-4 dark:border-white/10 dark:bg-[#1a1d21]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="line-clamp-1 text-sm font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                          {item.title}
                        </h4>
                        {item.projectUrl && (
                          <a
                            href={item.projectUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="shrink-0 text-xs text-[#0069d3] hover:underline dark:text-[#388efa]"
                          >
                            <ExternalLink className="size-3.5" />
                          </a>
                        )}
                      </div>
                      {item.description && (
                        <p className="mt-1.5 line-clamp-2 text-xs text-[#4b5563] dark:text-[#c7ccd2]">
                          {item.description}
                        </p>
                      )}
                      {item.technologies.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1">
                          {item.technologies.slice(0, 4).map((tech) => (
                            <span
                              key={tech}
                              className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] px-2 py-0.5 font-mono text-[10px] font-medium text-[#4b5563] dark:border-white/10 dark:bg-[#121416] dark:text-[#9a9fa5]"
                            >
                              {tech}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {(canUpdatePortfolio || canDeletePortfolio) && (
                      <div className="mt-3 flex items-center justify-end gap-1.5 border-t border-[#090a0c]/10 pt-2 dark:border-white/10">
                        {canUpdatePortfolio && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 rounded-none px-2 font-mono text-[10px] uppercase tracking-[0.06em]"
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
                            className="h-7 rounded-none px-2 text-xs text-destructive hover:text-destructive"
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

        {/* Right Column: Skills & CV */}
        <div className="space-y-6">
          {/* CV Section */}
          <section className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416]">
            <div className="flex items-center gap-2 border-b border-[#090a0c]/12 pb-3 dark:border-white/10">
              <FileText className="size-4 text-[#0069d3] dark:text-[#388efa]" />
              <div>
                <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">{t("cvSectionTitle")}</h3>
                <p className="text-[11px] text-[#686c72] dark:text-[#9a9fa5]">{t("uploadCvHint")}</p>
              </div>
            </div>

            <div className="mt-4">
              {freelancer?.cvFileName ? (
                <div className="rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-4 dark:border-white/10 dark:bg-[#1a1d21]">
                  <div className="flex items-start gap-3">
                    <div className="rounded-none border border-[#0069d3]/25 bg-[#0069d3]/10 p-2 text-[#0069d3] dark:border-[#388efa]/25 dark:bg-[#388efa]/15 dark:text-[#388efa]">
                      <FileText className="size-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                        {freelancer.cvFileName}
                      </p>
                      <p className="text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
                        {t("cvAvailableNotice")}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-col gap-2 border-t border-[#090a0c]/10 pt-3 dark:border-white/10">
                    {canAnalyzeCv && (
                      <Button
                        type="button"
                        size="sm"
                        className="h-9 w-full cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                        onClick={() => void handleAnalyzeCv()}
                        disabled={pendingAction === "cv-analyze" || pendingAction === "cv-upload"}
                      >
                        {pendingAction === "cv-analyze" ? (
                          <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="mr-1.5 size-3.5" />
                        )}
                        {pendingAction === "cv-analyze"
                          ? t("analyzingCv")
                          : t("analyzeCv")}
                      </Button>
                    )}

                    <div className="flex items-center gap-2">
                      {canDownloadCv && (
                        <Button
                          variant="outline"
                          size="sm"
                          asChild
                          className="h-8 flex-1 rounded-none border-[#090a0c]/15 bg-transparent font-mono text-[10px] uppercase tracking-[0.06em] dark:border-white/12"
                        >
                          <a
                            href={`/api/backend/profiles/${profileId}/cv/file`}
                            target="_blank"
                            rel="noreferrer"
                            download
                          >
                            <Download className="mr-1 size-3.5" />
                            {t("downloadCv")}
                          </a>
                        </Button>
                      )}
                      {canDeleteCv && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 rounded-none border-destructive/40 text-xs text-destructive hover:bg-destructive/10"
                          onClick={() => setCvToDelete(true)}
                          disabled={pendingAction === "cv-delete" || pendingAction === "cv-analyze"}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-none border border-dashed border-[#090a0c]/15 bg-[#f4f5f7] p-5 text-center dark:border-white/12 dark:bg-[#1a1d21]">
                  <FileText className="mx-auto size-7 text-[#686c72]/40 dark:text-[#9a9fa5]/40" />
                  <p className="mt-1.5 text-xs text-[#686c72] dark:text-[#9a9fa5]">{t("noCvUploaded")}</p>
                  {canUploadCv && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-3 h-8 cursor-pointer rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
                      onClick={() => cvInputRef.current?.click()}
                      disabled={pendingAction === "cv-upload"}
                    >
                      {pendingAction === "cv-upload" ? (
                        <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                      ) : (
                        <Upload className="mr-1.5 size-3.5" />
                      )}
                      {t("uploadCv")}
                    </Button>
                  )}
                </div>
              )}

              {/* Hidden file input */}
              <input
                ref={cvInputRef}
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleUploadCv(file);
                }}
              />

              {canUploadCv && freelancer?.cvFileName && (
                <div className="mt-2 text-center">
                  <button
                    type="button"
                    onClick={() => cvInputRef.current?.click()}
                    className="cursor-pointer font-mono text-[11px] uppercase tracking-[0.06em] text-[#0069d3] hover:underline dark:text-[#388efa]"
                  >
                    {t("replaceCv")}
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Skills Section */}
          <section className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416]">
            <div className="flex items-center justify-between border-b border-[#090a0c]/12 pb-3 dark:border-white/10">
              <div>
                <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
                  {t("skillsTitle")} ({skills.length})
                </h3>
                <p className="text-[11px] text-[#686c72] dark:text-[#9a9fa5]">{t("skillsDescription")}</p>
              </div>
              {canAddSkill && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setSkillDialogOpen(true)}
                  className="h-8 cursor-pointer gap-1 rounded-none border-[#0069d3]/40 bg-transparent font-mono text-[10px] uppercase tracking-[0.06em] text-[#0069d3] hover:bg-[#0069d3]/10 dark:border-[#388efa]/40 dark:text-[#388efa]"
                >
                  <Plus className="size-3.5" />
                  {t("addSkill")}
                </Button>
              )}
            </div>

            {skills.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#686c72] dark:text-[#9a9fa5]">
                {t("noSkillsOwner")}
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-[#090a0c]/10 dark:divide-white/10">
                {skills.map((s) => (
                  <li key={s.id} className="py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="truncate text-xs font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                            {s.skill.name}
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
                            {s.proficiencyLevel}/10 · {getProficiencyLabel(s.proficiencyLevel)}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]">
                          <div
                            className="h-full rounded-none bg-[#0069d3] dark:bg-[#388efa]"
                            style={{ width: `${s.proficiencyLevel * 10}%` }}
                          />
                        </div>
                      </div>
                      {canDeleteSkill && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="shrink-0 rounded-none text-[#686c72] hover:text-destructive dark:text-[#9a9fa5]"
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
        <DialogContent className="rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416] sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-mono text-xs font-semibold uppercase tracking-[0.08em]">{t("addSkillTitle")}</DialogTitle>
            <DialogDescription className="text-xs text-[#686c72] dark:text-[#9a9fa5]">{t("addSkillDescription")}</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddSkill} className="space-y-4">
            <div className="relative space-y-1.5" ref={skillPickerRef}>
              <Label htmlFor="skill-input" className="font-mono text-[11px] uppercase tracking-[0.06em]">{t("fieldSkillName")}</Label>
              <Input
                id="skill-input"
                autoComplete="off"
                className="h-10 rounded-none border-[#090a0c]/15 bg-[#f4f5f7] shadow-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21] dark:focus-visible:border-[#388efa]"
                placeholder={t("skillSearchPlaceholder")}
                value={skillName}
                onChange={(e) => {
                  setSkillName(e.target.value);
                  setIsSkillMenuOpen(true);
                }}
                onFocus={() => setIsSkillMenuOpen(true)}
              />
              {isSkillMenuOpen && availableSkillOptions.length > 0 && (
                <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-48 overflow-y-auto rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-1 shadow-lg dark:border-white/12 dark:bg-[#121416]">
                  {availableSkillOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className="w-full cursor-pointer rounded-none px-3 py-1.5 text-left text-xs text-[#090a0c] hover:bg-[#f4f5f7] dark:text-[#f0f2f5] dark:hover:bg-[#1a1d21]"
                      onClick={() => {
                        setSkillName(opt.name);
                        setIsSkillMenuOpen(false);
                      }}
                    >
                      {opt.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="skill-prof" className="font-mono text-[11px] uppercase tracking-[0.06em]">{t("fieldProficiency")}</Label>
              <Select value={skillLevel} onValueChange={(val) => val && setSkillLevel(val)}>
                <SelectTrigger id="skill-prof" className="h-10 rounded-none border-[#090a0c]/15 bg-[#f4f5f7] dark:border-white/12 dark:bg-[#1a1d21]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
                  {Array.from({ length: 10 }, (_, i) => i + 1).map((lvl) => (
                    <SelectItem key={lvl} value={String(lvl)} className="rounded-none">
                      {lvl}/10 · {getProficiencyLabel(lvl)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="h-9 rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
                onClick={() => setSkillDialogOpen(false)}
              >
                {t("cancel")}
              </Button>
              <Button
                type="submit"
                disabled={pendingAction === "skill-add"}
                className="h-9 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] font-mono text-[11px] uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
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
        <AlertDialogContent className="rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteSkillTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteSkillDescription", { name: skillToDelete?.skill.name ?? "" })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12">{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleDeleteSkill()}
              className="rounded-none bg-destructive font-mono text-[11px] uppercase tracking-[0.06em] text-white hover:bg-destructive/90"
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
        <DialogContent className="rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-mono text-xs font-semibold uppercase tracking-[0.08em]">
              {portfolioEditor === "new" ? t("addPortfolioTitle") : t("editPortfolioTitle")}
            </DialogTitle>
            <DialogDescription className="text-xs text-[#686c72] dark:text-[#9a9fa5]">{t("portfolioFormDescription")}</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSavePortfolio} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="pf-title" className="font-mono text-[11px] uppercase tracking-[0.06em]">{t("fieldProjectTitle")}</Label>
              <Input
                id="pf-title"
                className="h-10 rounded-none border-[#090a0c]/15 bg-[#f4f5f7] shadow-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21] dark:focus-visible:border-[#388efa]"
                value={portfolioForm.title}
                onChange={(e) => setPortfolioForm((prev) => ({ ...prev, title: e.target.value }))}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pf-desc" className="font-mono text-[11px] uppercase tracking-[0.06em]">{t("fieldDescription")}</Label>
              <Textarea
                id="pf-desc"
                rows={3}
                className="rounded-none border-[#090a0c]/15 bg-[#f4f5f7] shadow-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21] dark:focus-visible:border-[#388efa]"
                value={portfolioForm.description}
                onChange={(e) => setPortfolioForm((prev) => ({ ...prev, description: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="pf-tech" className="font-mono text-[11px] uppercase tracking-[0.06em]">{t("fieldTechnologies")}</Label>
                <span className="font-mono text-[10px] text-[#686c72] dark:text-[#9a9fa5]">{t("hintTechnologies")}</span>
              </div>
              <Input
                id="pf-tech"
                className="h-10 rounded-none border-[#090a0c]/15 bg-[#f4f5f7] shadow-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21] dark:focus-visible:border-[#388efa]"
                placeholder={t("technologiesPlaceholder")}
                value={portfolioForm.technologies}
                onChange={(e) => setPortfolioForm((prev) => ({ ...prev, technologies: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pf-url" className="font-mono text-[11px] uppercase tracking-[0.06em]">{t("fieldProjectUrl")}</Label>
              <Input
                id="pf-url"
                className="h-10 rounded-none border-[#090a0c]/15 bg-[#f4f5f7] shadow-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21] dark:focus-visible:border-[#388efa]"
                placeholder={t("projectUrlPlaceholder")}
                value={portfolioForm.projectUrl}
                onChange={(e) => setPortfolioForm((prev) => ({ ...prev, projectUrl: e.target.value }))}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="h-9 rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
                onClick={() => setPortfolioEditor(null)}
              >
                {t("cancel")}
              </Button>
              <Button
                type="submit"
                disabled={pendingAction === "portfolio-save"}
                className="h-9 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] font-mono text-[11px] uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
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
        <AlertDialogContent className="rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deletePortfolioTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deletePortfolioDescription", { title: portfolioToDelete?.title ?? "" })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12">{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleDeletePortfolio()}
              className="rounded-none bg-destructive font-mono text-[11px] uppercase tracking-[0.06em] text-white hover:bg-destructive/90"
            >
              {t("confirmDelete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog: Delete CV */}
      <AlertDialog open={cvToDelete} onOpenChange={setCvToDelete}>
        <AlertDialogContent className="rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteCvConfirm")}</AlertDialogTitle>
            <AlertDialogDescription>{t("deleteCvDesc")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12">{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleDeleteCv()}
              className="rounded-none bg-destructive font-mono text-[11px] uppercase tracking-[0.06em] text-white hover:bg-destructive/90"
            >
              {t("deleteCv")}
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
            void loadAll();
          }}
        />
      )}
    </div>
  );
}
