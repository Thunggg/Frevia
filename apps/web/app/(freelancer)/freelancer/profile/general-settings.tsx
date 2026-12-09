"use client";

import { ProfileOverviewCardSkeleton } from "@/components/profile/profile-skeletons";
import { accountProfileApi } from "@/apiRequests/account-profile";
import { profileApiRequest } from "@/apiRequests/profile";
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
  AlertDialogTrigger,
} from "@repo/ui/components/shadcn/alert-dialog";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/shadcn/avatar";
import { Badge } from "@repo/ui/components/shadcn/badge";
import { Button } from "@repo/ui/components/shadcn/button";
import { Input } from "@repo/ui/components/shadcn/input";
import { Label } from "@repo/ui/components/shadcn/label";
import { Textarea } from "@repo/ui/components/shadcn/textarea";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import {
  ChangePasswordSchema,
  RoleName,
  UpdateGeneralProfileSchema,
  type CvAnalysisDraftType,
  type GeneralProfileType,
} from "@shared/types";
import {
  FreelancerProfileOverview,
  type FreelancerProfileOverviewProps,
} from "./freelancer-profile-overview";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/shadcn/dialog";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { CvAnalysisDialog } from "./cv-analysis-dialog";
import { useActionPermission } from "@/hooks/use-action-permission";
import { useBackendMessage } from "@/hooks/use-backend-message";
import { useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Clock3,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  LockKeyhole,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  UserRound,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

const MAX_AVATAR_SIZE = 5 * 1024 * 1024;
const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ROLE_KEYS = ["ADMIN", "CLIENT", "FREELANCER", "EXPERT"] as const;
const MAX_CV_SIZE = 10 * 1024 * 1024;
type FieldErrors = Record<string, string>;

/**
 * `account-profile.model.ts` khai báo message validation bằng key i18n dạng
 * "Error.X" (xem account-profile.message.ts). Form này gọi `safeParse` trực
 * tiếp nên không đi qua useTranslatedResolver, vì vậy phải tự dịch key đó bằng
 * useBackendMessage(). Message không phải key (mặc định của zod) rơi về
 * errInvalidValue nên không bao giờ lộ tiếng Anh.
 */

/**
 * Lỗi từ ApiFail đi qua proxy BFF đã được dịch sẵn (error.details[].message
 * chứa key i18n), nên GIỮ NGUYÊN. Mọi lỗi khác (TypeError khi mất mạng...) là
 * text tiếng Anh do runtime sinh ra nên trả về fallback đã dịch.
 */
function messageFrom(error: unknown, fallback: string) {
  if (error instanceof ApiFail)
    return error.response.error.details?.[0]?.message ?? error.message;
  return fallback;
}

function validationErrors(
  issues: { path: PropertyKey[]; message: string }[],
  resolve: (message: string) => string,
) {
  return issues.reduce<FieldErrors>((errors, issue) => {
    const field = String(issue.path[0] ?? "form");
    errors[field] ??= resolve(issue.message);
    return errors;
  }, {});
}

function PasswordInput({
  id,
  label,
  value,
  error,
  autoComplete,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  error?: string;
  autoComplete: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const t = useTranslations("generalSettings");
  const [visible, setVisible] = useState(false);
  const errorId = `${id}-error`;
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className="pr-10"
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          className="absolute right-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--profile-accent,#4fae2e)]/40"
          aria-label={
            visible
              ? t("hidePassword", { field: label })
              : t("showPassword", { field: label })
          }
          disabled={disabled}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      {error && (
        <p id={errorId} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function GeneralSettings({
  hideFreelancerFields = false,
  hideBio = false,
  showAppearance = true,
  accent = "green",
  freelancerOverview,
  personalOverview,
  onPersonalProfileSaved,
}: {
  hideFreelancerFields?: boolean;
  hideBio?: boolean;
  showAppearance?: boolean;
  accent?: "green" | "blue";
  personalOverview?: (
    account: GeneralProfileType,
    onEditPersonal: () => void,
  ) => ReactNode;
  onPersonalProfileSaved?: () => void;
  freelancerOverview?: Omit<
    FreelancerProfileOverviewProps,
    "account" | "onEditPersonal"
  >;
} = {}) {
  const hasOverview = Boolean(freelancerOverview || personalOverview);
  const router = useRouter();
  const queryClient = useQueryClient();
  const t = useTranslations("generalSettings");
  const tSettings = useTranslations("clientProfileSettings");
  const tRole = useTranslations("roleName");
  const tCommon = useTranslations("common");
  const activeLocale = useLocale();
  const { can, isLoading: isPermissionLoading } = useActionPermission();
  const canViewAccountProfile = can("GET", "/api/account-profile");
  const canUpdateAccountProfile = can("PUT", "/api/account-profile");
  const canChangePassword = can("PUT", "/api/account-profile/password");
  const canUploadAvatar = can("POST", "/api/account-profile/avatar");

  const canUploadCv = can("POST", "/api/profiles/:id/cv");
  const canDownloadCv = can("GET", "/api/profiles/:id/cv/file");
  const canAnalyzeCv = can("POST", "/api/profiles/:id/cv/analyze");
  const canDeleteCv = can("DELETE", "/api/profiles/:id/cv");
  const canViewCvAnalysis = can("GET", "/api/profiles/:id/cv/analysis");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cvInputRef = useRef<HTMLInputElement>(null);
  const [personalEditorOpen, setPersonalEditorOpen] = useState(false);
  const [profile, setProfile] = useState<GeneralProfileType | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [avatar, setAvatar] = useState<File | null>(null);
  const [cvFileName, setCvFileName] = useState<string | null>(null);
  const [cvError, setCvError] = useState<string | null>(null);
  const [cvAnalysisDraft, setCvAnalysisDraft] =
    useState<CvAnalysisDraftType | null>(null);
  const [cvAnalysisDialogOpen, setCvAnalysisDialogOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [profileErrors, setProfileErrors] = useState<FieldErrors>({});
  const [passwordErrors, setPasswordErrors] = useState<FieldErrors>({});
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>("load");

  const avatarPreview = useMemo(
    () => (avatar ? URL.createObjectURL(avatar) : null),
    [avatar],
  );
  useEffect(
    () => () => {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    },
    [avatarPreview],
  );

  const toMessage = useCallback(
    (error: unknown) => messageFrom(error, tSettings("somethingWentWrong")),
    [tSettings],
  );

  const toBackendMessage = useBackendMessage();
  const resolveIssue = useCallback(
    (message: string) =>
      message.startsWith("Error.")
        ? toBackendMessage(message)
        : t("errInvalidValue"),
    [toBackendMessage, t],
  );

  const roleLabel = (name: string) =>
    (ROLE_KEYS as readonly string[]).includes(name) ? tRole(name) : name;

  const load = useCallback(async () => {
    if (isPermissionLoading) return;
    if (!canViewAccountProfile) {
      setPending(null);
      return;
    }
    setPending("load");
    setLoadError(null);
    try {
      const response = await accountProfileApi.getGeneralProfile();
      setProfile(response.data);
      setDisplayName(response.data.displayName ?? "");
      setBio(response.data.bio ?? "");
      const isFreelancer =
        !hideFreelancerFields &&
        response.data.roles.some((role) => role.name === RoleName.FREELANCER);
      if (isFreelancer) {
        try {
          const detail = await profileApiRequest.getProfileDetail(
            response.data.id,
          );
          setCvFileName(detail.data.freelancerProfile?.cvFileName ?? null);
        } catch {
          setCvFileName(null);
        }
      }
    } catch (error) {
      setLoadError(toMessage(error));
    } finally {
      setPending(null);
    }
  }, [
    isPermissionLoading,
    canViewAccountProfile,
    toMessage,
    hideFreelancerFields,
  ]);
  useEffect(() => void load(), [load]);

  const busy = pending !== null;
  const isFreelancer =
    !hideFreelancerFields &&
    (profile?.roles.some((role) => role.name === RoleName.FREELANCER) ?? false);
  const profileChanged =
    displayName !== (profile?.displayName ?? "") ||
    bio !== (profile?.bio ?? "");

  const chooseCvFile = (file: File | null) => {
    if (!canUploadCv) return;
    setCvError(null);
    if (!file) {
      if (cvInputRef.current) cvInputRef.current.value = "";
      return;
    }
    if (file.type !== "application/pdf" || file.size > MAX_CV_SIZE) {
      setCvError("Choose a PDF file no larger than 10 MB.");
      if (cvInputRef.current) cvInputRef.current.value = "";
      return;
    }
    void uploadCv(file);
  };

  const handleAnalyzeCv = async () => {
    if (!profile || !canAnalyzeCv) return;
    setPending("cv-analyze");
    try {
      const res = await profileApiRequest.analyzeCv(profile.id);
      if (res.data?.analysis) {
        setCvAnalysisDraft(res.data.analysis);
        setCvAnalysisDialogOpen(true);
      } else {
        toastError({
          message: t("aiAnalyzeFailed"),
        });
      }
    } catch (err) {
      toastError({
        message: toMessage(err),
      });
    } finally {
      setPending(null);
    }
  };

  const uploadCv = async (file: File) => {
    if (!profile || !canUploadCv) return;
    setPending("cv");
    try {
      const response = await profileApiRequest.uploadCv(profile.id, file);
      setCvFileName(response.data.cvFileName);
      if (cvInputRef.current) cvInputRef.current.value = "";
      toastSuccess({ message: "CV uploaded successfully." });
      void handleAnalyzeCv();
    } catch (error) {
      setCvError(toMessage(error));
      toastError({ message: toMessage(error) });
    } finally {
      setPending(null);
    }
  };

  const deleteCv = async () => {
    if (!profile || !canDeleteCv) return;
    setPending("cv-delete");
    try {
      await profileApiRequest.deleteCv(profile.id);
      setCvFileName(null);
      setCvError(null);
      setCvAnalysisDraft(null);
      setCvAnalysisDialogOpen(false);
      toastSuccess({ message: "CV deleted successfully." });
    } catch (error) {
      toastError({ message: toMessage(error) });
    } finally {
      setPending(null);
    }
  };

  const saveProfile = async (event: FormEvent) => {
    event.preventDefault();
    if (!canUpdateAccountProfile) return;
    const parsed = UpdateGeneralProfileSchema.safeParse({
      displayName,
      ...(hideBio ? {} : { bio: bio.trim() || null }),
    });
    if (!parsed.success) {
      setProfileErrors(validationErrors(parsed.error.issues, resolveIssue));
      return;
    }
    setProfileErrors({});
    setPending("profile");
    try {
      const response = await accountProfileApi.updateGeneralProfile(
        parsed.data,
      );
      if (!response.data.reviewRequired) {
        setProfile((current) =>
          current
            ? {
                ...current,
                displayName: parsed.data.displayName,
                ...(hideBio ? {} : { bio: parsed.data.bio ?? null }),
                profileCompletionPercent: response.data.profileStrength,
              }
            : current,
        );
        await queryClient.invalidateQueries({ queryKey: ["me"] });
        router.refresh();
      }
      if (freelancerOverview) {
        await queryClient.invalidateQueries({
          queryKey: [
            "freelancer-profile-overview",
            freelancerOverview.profileId,
          ],
        });
      }
      if (hasOverview) {
        setPersonalEditorOpen(false);
        onPersonalProfileSaved?.();
      }
      toastSuccess({ message: response.data.message });
    } catch (error) {
      setProfileErrors({ form: toMessage(error) });
      toastError({ message: toMessage(error) });
    } finally {
      setPending(null);
    }
  };

  const chooseAvatar = (file: File | null) => {
    setAvatarError(null);
    if (!file) {
      setAvatar(null);
      return;
    }
    if (!AVATAR_TYPES.includes(file.type) || file.size > MAX_AVATAR_SIZE) {
      setAvatar(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setAvatarError(t("avatarTypeError"));
      return;
    }
    setAvatar(file);
  };

  const uploadAvatar = async (event: FormEvent) => {
    event.preventDefault();
    if (!canUploadAvatar) return;
    if (!avatar) {
      setAvatarError(t("avatarRequired"));
      return;
    }
    setAvatarError(null);
    setPending("avatar");
    try {
      const response = await accountProfileApi.uploadAvatar(avatar);
      setProfile((current) =>
        current ? { ...current, avatarUrl: response.data.avatarUrl } : current,
      );
      setAvatar(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      router.refresh();
      toastSuccess({ message: t("avatarUpdated") });
    } catch (error) {
      setAvatarError(toMessage(error));
      toastError({ message: toMessage(error) });
    } finally {
      setPending(null);
    }
  };

  const changePassword = async (event: FormEvent) => {
    event.preventDefault();
    if (!canChangePassword) return;
    const parsed = ChangePasswordSchema.safeParse({
      currentPassword,
      newPassword,
      confirmPassword,
    });
    if (!parsed.success) {
      setPasswordErrors(validationErrors(parsed.error.issues, resolveIssue));
      return;
    }
    setPasswordErrors({});
    setPending("password");
    try {
      await accountProfileApi.changePassword(parsed.data);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toastSuccess({ message: t("passwordChanged") });
    } catch (error) {
      setPasswordErrors({ form: toMessage(error) });
      toastError({ message: toMessage(error) });
    } finally {
      setPending(null);
    }
  };

  if (pending === "load") {
    return <ProfileOverviewCardSkeleton label={t("loadingProfileAria")} />;
  }

  if (!isPermissionLoading && !canViewAccountProfile) {
    return (
      <div className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-12 text-center text-[#686c72] dark:border-white/10 dark:bg-[#121416] dark:text-[#9a9fa5]">
        <UserRound className="mx-auto mb-3 size-10 text-[#686c72]/60 dark:text-[#9a9fa5]/60" />
        <p className="text-base font-medium text-[#090a0c] dark:text-[#f0f2f5]">
          {t("noPermissionTitle")}
        </p>
        <p className="mt-1 text-sm text-[#686c72] dark:text-[#9a9fa5]">
          {t("noPermissionViewProfile")}
        </p>
      </div>
    );
  }

  if (loadError || !profile) {
    return (
      <div className="rounded-none border border-destructive/40 bg-destructive/5 px-6 py-12 text-center">
        <AlertCircle className="mx-auto size-7 text-destructive" />
        <h2 className="mt-3 text-lg font-semibold text-[#090a0c] dark:text-[#f0f2f5]">{t("loadFailedTitle")}</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-[#686c72] dark:text-[#9a9fa5]">
          {loadError ?? t("profileUnavailable")}
        </p>
        <Button
          className="mt-5 h-9 rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
          variant="outline"
          onClick={() => void load()}
        >
          <RefreshCw className="size-4" />
          {tSettings("tryAgain")}
        </Button>
      </div>
    );
  }

  const personalFields = (
    <div className="space-y-6">
      <section className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416] sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar className="size-24 rounded-none border border-[#090a0c]/12 dark:border-white/10">
            <AvatarImage
              src={avatarPreview ?? profile.avatarUrl ?? undefined}
              alt={t("avatarAlt", {
                name: profile.displayName ?? t("userFallback"),
              })}
            />
            <AvatarFallback className="rounded-none bg-[#0069d3]/10 font-mono text-2xl font-semibold text-[#0069d3] dark:bg-[#388efa]/15 dark:text-[#388efa]">
              {(profile.displayName ?? profile.email).slice(0, 1).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <Camera className="size-4 text-[#0069d3] dark:text-[#388efa]" />
              <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
                {t("profilePhotoTitle")}
              </h2>
            </div>
            <p className="mt-1 truncate font-mono text-xs text-[#686c72] dark:text-[#9a9fa5]">
              {profile.email}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {profile.roles.map((role) => (
                <Badge
                  key={role.name}
                  variant={role.isPrimary ? "default" : "secondary"}
                  className={
                    role.isPrimary
                      ? "rounded-none bg-[#0069d3] font-mono text-[10px] uppercase tracking-[0.06em] text-white dark:bg-[#388efa] dark:text-[#090a0c]"
                      : "rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] font-mono text-[10px] uppercase tracking-[0.06em] dark:border-white/10 dark:bg-[#1a1d21]"
                  }
                >
                  {roleLabel(role.name)}
                  {role.isPrimary ? t("activeRoleSuffix") : ""}
                </Badge>
              ))}
            </div>
          </div>
        </div>
        {canUploadAvatar && (
          <form className="mt-6" onSubmit={uploadAvatar}>
            <Label htmlFor="profile-avatar" className="font-mono text-[11px] uppercase tracking-[0.06em]">
              {t("chooseNewPhoto")}
            </Label>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row">
              <Input
                ref={fileInputRef}
                id="profile-avatar"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="h-10 rounded-none border-[#090a0c]/15 bg-[#f4f5f7] shadow-none dark:border-white/12 dark:bg-[#1a1d21]"
                disabled={busy}
                aria-invalid={Boolean(avatarError)}
                aria-describedby="profile-avatar-help"
                onChange={(event) =>
                  chooseAvatar(event.target.files?.[0] ?? null)
                }
              />
              <Button
                type="submit"
                variant="outline"
                className="h-10 rounded-none border-[#090a0c]/15 bg-transparent font-mono text-[11px] uppercase tracking-[0.06em] hover:border-[#0069d3] hover:text-[#0069d3] dark:border-white/12 dark:hover:border-[#388efa] dark:hover:text-[#388efa]"
                disabled={busy || !avatar}
              >
                {pending === "avatar" ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <Camera />
                )}
                {t("uploadPhoto")}
              </Button>
            </div>
            <p
              id="profile-avatar-help"
              className={`mt-2 text-xs ${avatarError ? "text-destructive" : "text-[#686c72] dark:text-[#9a9fa5]"}`}
            >
              {avatarError ??
                (avatar
                  ? t("avatarSelected", { name: avatar.name })
                  : t("avatarHelp"))}
            </p>
          </form>
        )}
      </section>

      <section className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416] sm:p-6">
        <div className="flex items-center gap-2">
          <UserRound className="size-4 text-[#0069d3] dark:text-[#388efa]" />
          <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
            {t("generalInfoTitle")}
          </h2>
        </div>
        <p className="mt-1 text-sm text-[#686c72] dark:text-[#9a9fa5]">
          {t("generalInfoHint")}
        </p>
        <form className="mt-6 space-y-5" onSubmit={saveProfile} noValidate>
          <div className="space-y-2">
            <Label htmlFor="display-name" className="font-mono text-[11px] uppercase tracking-[0.06em]">
              {t("displayNameLabel")}
            </Label>
            <Input
              id="display-name"
              maxLength={255}
              className="h-10 rounded-none border-[#090a0c]/15 bg-[#f4f5f7] shadow-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21] dark:focus-visible:border-[#388efa]"
              value={displayName}
              disabled={busy}
              aria-invalid={Boolean(profileErrors.displayName)}
              aria-describedby={
                profileErrors.displayName ? "display-name-error" : undefined
              }
              onChange={(event) => {
                setDisplayName(event.target.value);
                setProfileErrors((errors) => ({
                  ...errors,
                  displayName: "",
                  form: "",
                }));
              }}
            />
            {profileErrors.displayName && (
              <p id="display-name-error" className="text-xs text-destructive">
                {profileErrors.displayName}
              </p>
            )}
          </div>
          {!hideBio && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-4">
                <Label htmlFor="profile-bio" className="font-mono text-[11px] uppercase tracking-[0.06em]">
                  {t("bioLabel")}
                </Label>
                <span className="font-mono text-[11px] tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
                  {t("bioCounter", { count: bio.length })}
                </span>
              </div>
              <Textarea
                id="profile-bio"
                rows={6}
                maxLength={5000}
                className="rounded-none border-[#090a0c]/15 bg-[#f4f5f7] shadow-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21] dark:focus-visible:border-[#388efa]"
                value={bio}
                disabled={busy}
                aria-invalid={Boolean(profileErrors.bio)}
                aria-describedby={
                  profileErrors.bio ? "profile-bio-error" : undefined
                }
                placeholder={t("bioPlaceholder")}
                onChange={(event) => {
                  setBio(event.target.value);
                  setProfileErrors((errors) => ({
                    ...errors,
                    bio: "",
                    form: "",
                  }));
                }}
              />
              {profileErrors.bio && (
                <p id="profile-bio-error" className="text-xs text-destructive">
                  {profileErrors.bio}
                </p>
              )}
            </div>
          )}
          {profileErrors.form && (
            <p className="text-sm text-destructive">{profileErrors.form}</p>
          )}
          {canUpdateAccountProfile && (
            <Button
              className="h-10 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] px-5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
              disabled={busy || !profileChanged}
            >
              {pending === "profile" ? (
                <Loader2 className="animate-spin" />
              ) : (
                <Save />
              )}
              {tSettings("saveChanges")}
            </Button>
          )}
        </form>
      </section>
    </div>
  );

  return (
    <div
      className={
        hasOverview
          ? "space-y-8"
          : "grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]"
      }
      style={
        accent === "blue"
          ? ({
              "--profile-accent": "#0069D3",
              "--profile-accent-hover": "#0058b3",
            } as React.CSSProperties)
          : undefined
      }
    >
      <div className="space-y-8">
        {hasOverview ? (
          <>
            {freelancerOverview ? (
              <FreelancerProfileOverview
                {...freelancerOverview}
                account={profile}
                onEditPersonal={() => setPersonalEditorOpen(true)}
              />
            ) : (
              personalOverview?.(profile, () => setPersonalEditorOpen(true))
            )}
            <Dialog
              open={personalEditorOpen}
              onOpenChange={(open) => {
                if (!busy) setPersonalEditorOpen(open);
              }}
            >
              <DialogContent className="max-h-[85dvh] overflow-y-auto rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416] sm:max-w-2xl">
                <DialogHeader>
                  <DialogTitle className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
                    {t("generalInfoTitle")}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-[#686c72] dark:text-[#9a9fa5]">
                    {t("generalInfoHint")}
                  </DialogDescription>
                </DialogHeader>
                {personalFields}
              </DialogContent>
            </Dialog>
          </>
        ) : (
          personalFields
        )}

        {profile && isFreelancer ? (
          <section className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416] sm:p-6">
            <div className="flex items-center gap-2">
              <FileText className="size-4 text-[#0069d3] dark:text-[#388efa]" />
              <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
                Curriculum vitae
              </h2>
            </div>
            <p className="mt-1.5 text-sm text-[#686c72] dark:text-[#9a9fa5]">
              PDF only, up to 10 MB.
            </p>
            {cvFileName ? (
              canDownloadCv ? (
                <a
                  className="mt-4 flex max-w-full min-w-0 items-center gap-2 font-mono text-xs font-medium text-[#0069d3] hover:underline dark:text-[#388efa]"
                  href={`/api/backend/profiles/${profile.id}/cv/file`}
                >
                  <FileText className="size-4 shrink-0" />
                  <span className="min-w-0 truncate">{cvFileName}</span>
                </a>
              ) : (
                <div className="mt-4 flex max-w-full min-w-0 items-center gap-2 font-mono text-xs font-medium text-[#686c72] dark:text-[#9a9fa5]">
                  <FileText className="size-4 shrink-0" />
                  <span className="min-w-0 truncate">{cvFileName}</span>
                </div>
              )
            ) : (
              <p className="mt-4 text-sm text-[#686c72] dark:text-[#9a9fa5]">
                Upload a CV so it is ready when you need it.
              </p>
            )}
            <input
              ref={cvInputRef}
              id="profile-cv"
              className="sr-only"
              type="file"
              accept="application/pdf,.pdf"
              disabled={busy || !canUploadCv}
              onChange={(event) =>
                chooseCvFile(event.target.files?.[0] ?? null)
              }
            />
            {canUploadCv && (
              <Button
                type="button"
                className="mt-4 h-9 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                disabled={busy}
                onClick={() => cvInputRef.current?.click()}
              >
                {pending === "cv" ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <Upload />
                )}
                {cvFileName ? "Replace CV" : "Upload CV"}
              </Button>
            )}
            {canAnalyzeCv && cvFileName ? (
              <Button
                type="button"
                variant="outline"
                className="mt-4 ml-2 h-9 cursor-pointer rounded-none border-[#090a0c]/15 font-mono text-[11px] font-medium uppercase tracking-[0.06em] hover:border-[#0069d3] hover:text-[#0069d3] dark:border-white/12 dark:hover:border-[#388efa] dark:hover:text-[#388efa]"
                disabled={busy}
                onClick={() => void handleAnalyzeCv()}
              >
                {pending === "cv-analyze" ? (
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                ) : (
                  <Sparkles className="mr-1.5 size-4" />
                )}
                {pending === "cv-analyze"
                  ? t("analyzingCv")
                  : t("analyzeCvWithAi")}
              </Button>
            ) : null}
            {canDeleteCv && cvFileName ? (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    type="button"
                    variant="destructive"
                    className="mt-4 ml-2 h-9 cursor-pointer rounded-none font-mono text-[11px] uppercase tracking-[0.06em]"
                    disabled={busy}
                  >
                    {pending === "cv-delete" ? (
                      <Loader2 className="animate-spin" />
                    ) : (
                      <Trash2 />
                    )}
                    {t("deleteCvButton")}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
                  <AlertDialogHeader>
                    <AlertDialogTitle>{t("deleteCvTitle")}</AlertDialogTitle>
                    <AlertDialogDescription>
                      {t("deleteCvDescription")}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel
                      disabled={pending === "cv-delete"}
                      className="rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
                    >
                      {tCommon("cancel")}
                    </AlertDialogCancel>
                    <AlertDialogAction
                      disabled={pending === "cv-delete"}
                      className="rounded-none bg-destructive font-mono text-[11px] uppercase tracking-[0.06em] text-white hover:bg-destructive/90"
                      onClick={(event) => {
                        event.preventDefault();
                        void deleteCv();
                      }}
                    >
                      {pending === "cv-delete" ? (
                        <Loader2 className="animate-spin" />
                      ) : (
                        <Trash2 />
                      )}
                      {t("deleteCvButton")}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : null}
            <p
              id="profile-cv-help"
              className={`mt-2 text-xs ${cvError ? "text-destructive" : "text-[#686c72] dark:text-[#9a9fa5]"}`}
            >
              {cvError ?? t("cvClientHint")}
            </p>
          </section>
        ) : null}
      </div>

      <div className="space-y-5">
        {showAppearance && (
          <section className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416] sm:p-6">
            <div className="flex items-center gap-2">
              <Sun className="size-4 text-[#0069d3] dark:text-[#388efa]" />
              <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
                {tCommon("theme")} & {tCommon("language")}
              </h2>
            </div>
            <p className="mt-2 text-sm text-[#686c72] dark:text-[#9a9fa5]">
              {activeLocale === "vi"
                ? "Tùy chỉnh giao diện hiển thị và ngôn ngữ hệ thống."
                : "Customize display theme and system language."}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2.5 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] px-3.5 py-2 dark:border-white/10 dark:bg-[#1a1d21]">
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                  {tCommon("theme")}:
                </span>
                <ThemeToggle />
              </div>
              <div className="flex items-center gap-2.5 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] px-3.5 py-2 dark:border-white/10 dark:bg-[#1a1d21]">
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                  {tCommon("language")}:
                </span>
                <LanguageSwitcher />
              </div>
            </div>
          </section>
        )}

        {canChangePassword && (
          <section className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416] sm:p-6">
            <div className="flex items-center gap-2">
              <LockKeyhole className="size-4 text-[#0069d3] dark:text-[#388efa]" />
              <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
                {t("changePasswordTitle")}
              </h2>
            </div>
            <p className="mt-2 text-sm text-[#686c72] dark:text-[#9a9fa5]">
              {t("passwordHint")}
            </p>
            <form
              className={
                hasOverview
                  ? "mt-5 grid gap-4 md:grid-cols-3"
                  : "mt-5 space-y-4"
              }
              onSubmit={changePassword}
              noValidate
            >
              <PasswordInput
                id="current-password"
                label={t("currentPasswordLabel")}
                value={currentPassword}
                error={passwordErrors.currentPassword}
                autoComplete="current-password"
                disabled={busy}
                onChange={(value) => {
                  setCurrentPassword(value);
                  setPasswordErrors((errors) => ({
                    ...errors,
                    currentPassword: "",
                    form: "",
                  }));
                }}
              />
              <PasswordInput
                id="new-password"
                label={t("newPasswordLabel")}
                value={newPassword}
                error={passwordErrors.newPassword}
                autoComplete="new-password"
                disabled={busy}
                onChange={(value) => {
                  setNewPassword(value);
                  setPasswordErrors((errors) => ({
                    ...errors,
                    newPassword: "",
                    form: "",
                  }));
                }}
              />
              <PasswordInput
                id="confirm-password"
                label={t("confirmPasswordLabel")}
                value={confirmPassword}
                error={passwordErrors.confirmPassword}
                autoComplete="new-password"
                disabled={busy}
                onChange={(value) => {
                  setConfirmPassword(value);
                  setPasswordErrors((errors) => ({
                    ...errors,
                    confirmPassword: "",
                    form: "",
                  }));
                }}
              />
              {passwordErrors.form && (
                <p
                  className={
                    hasOverview
                      ? "text-sm text-destructive md:col-span-3"
                      : "text-sm text-destructive"
                  }
                >
                  {passwordErrors.form}
                </p>
              )}
              <Button
                type="submit"
                className={`h-10 rounded-none border-[#090a0c]/15 bg-transparent font-mono text-[11px] font-medium uppercase tracking-[0.06em] hover:border-[#0069d3] hover:text-[#0069d3] dark:border-white/12 dark:hover:border-[#388efa] dark:hover:text-[#388efa] ${hasOverview ? "md:col-span-3 md:w-fit" : "w-full"}`}
                variant="outline"
                disabled={busy}
              >
                {pending === "password" ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <ShieldCheck />
                )}
                {t("changePasswordAction")}
              </Button>
            </form>
          </section>
        )}
        {!hasOverview &&
          (profile.profileCompletionPercent < 20 ? (
            <div className="flex gap-3 rounded-none border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
              <Clock3 className="mt-0.5 size-4 shrink-0" />
              <p>
                {t("strengthLow", {
                  percent: profile.profileCompletionPercent,
                })}
              </p>
            </div>
          ) : (
            <div className="flex gap-3 rounded-none border border-[#0069d3]/25 bg-[#0069d3]/5 p-4 text-sm dark:border-[#388efa]/25 dark:bg-[#388efa]/10">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#0069d3] dark:text-[#388efa]" />
              <p className="text-[#4b5563] dark:text-[#c7ccd2]">{t("strengthOk")}</p>
            </div>
          ))}
      </div>

      {cvAnalysisDraft && profile && canViewCvAnalysis && (
        <CvAnalysisDialog
          profileId={profile.id}
          draft={cvAnalysisDraft}
          open={cvAnalysisDialogOpen}
          onOpenChange={setCvAnalysisDialogOpen}
          onConfirmed={() => {
            void load();
          }}
        />
      )}
    </div>
  );
}
