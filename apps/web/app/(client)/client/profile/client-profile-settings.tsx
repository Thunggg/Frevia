"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useSearchParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import "@/app/components/home-landing.css";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "motion/react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/shadcn/avatar";
import { Badge } from "@repo/ui/components/shadcn/badge";
import { Button } from "@repo/ui/components/shadcn/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@repo/ui/components/shadcn/alert-dialog";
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
import {
  ClientFavoritesGridSkeleton,
  ProfileOverviewCardSkeleton,
} from "@/components/profile/profile-skeletons";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import {
  Building2,
  ExternalLink,
  Heart,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
} from "@/components/icons";
import { ShieldCheck } from "lucide-react";
import { IdentityVerificationForm } from "@/app/(freelancer)/freelancer/profile/identity-verification-form";
import { accountProfileApi } from "@/apiRequests/account-profile";
import { profileRevisionApiRequest } from "@/apiRequests/profile-revision";
import { useActionPermission } from "@/hooks/use-action-permission";
import { ApiFail } from "@/lib/http";
import { ProfileReviewStatus } from "@/components/profile-review-status";
import { FreelancerProfileSheet } from "@/app/(client)/_components/freelancer-profile-sheet";
import { ClientProfileOverview } from "./client-profile-overview";
import { GeneralSettings } from "@/app/(freelancer)/freelancer/profile/general-settings";
import { VerifiedBadge } from "@/components/verified-badge";
import {
  SocialPlatform,
  UpdateClientProfileSchema,
  VerificationStatus,
  type DiscoverFreelancerType,
  type FavoriteFreelancerType,
  type IdentityVerificationStatusType,
  type SocialLinkType,
  type SocialPlatformType,
  type ProfileRevisionType,
} from "@shared/types";

/**
 * Lỗi từ ApiFail đi qua proxy BFF đã được dịch sẵn (error.details[].message
 * chứa key i18n), nên GIỮ NGUYÊN.
 *
 * Mọi lỗi khác (ví dụ TypeError "Failed to fetch" khi mất mạng) là text tiếng
 * Anh do runtime sinh ra, không phải key dịch — trả về fallback đã dịch thay
 * vì để lộ tiếng Anh cho người dùng.
 */
function errorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiFail) {
    return error.response.error.details?.[0]?.message ?? error.message;
  }
  return fallback;
}

type TabKey = "personal" | "company" | "identity" | "social" | "favorites" | "following";

const DOCUMENT_TYPE_KEYS = [
  "ID_CARD",
  "PASSPORT",
  "DRIVER_LICENSE",
  "RESIDENCE_PERMIT",
  "OTHER",
] as const;

const VERIFICATION_STATUS_KEYS = ["PENDING", "APPROVED", "REJECTED"] as const;

const SOCIAL_PLATFORM_KEYS = [
  "GITHUB",
  "LINKEDIN",
  "TWITTER",
  "FACEBOOK",
  "INSTAGRAM",
  "YOUTUBE",
  "WEBSITE",
  "OTHER",
] as const;

type ClientProfileSettingsProps = {
  userId: number;
};

export function ClientProfileSettings({ userId }: ClientProfileSettingsProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const format = useFormatter();
  const t = useTranslations("clientProfileSettings");
  const tCommon = useTranslations("common");
  const [socialLinkToDelete, setSocialLinkToDelete] = useState<SocialLinkType | null>(null);
  const [deletingSocialLink, setDeletingSocialLink] = useState(false);
  const tPlatform = useTranslations("socialPlatform");
  const tRole = useTranslations("roleName");
  const tDocument = useTranslations("documentType");
  const tVerification = useTranslations("verificationStatus");
  const tAccountProfile = useTranslations("accountProfile");

  const documentTypeLabel = (value: string) =>
    (DOCUMENT_TYPE_KEYS as readonly string[]).includes(value)
      ? tDocument(value)
      : value;

  const verificationStatusLabel = (value: string | null | undefined) =>
    value && (VERIFICATION_STATUS_KEYS as readonly string[]).includes(value)
      ? tVerification(value)
      : tVerification("NOT_SUBMITTED");

  const platformLabel = (value: string) =>
    (SOCIAL_PLATFORM_KEYS as readonly string[]).includes(value)
      ? tPlatform(value)
      : value;

  const { can } = useActionPermission();
  const canUpdateClientProfile = can("PUT", "/api/clients/me/profile");
  const canViewFavorites = can("GET", "/api/favorites/freelancers");
  const canRemoveFavorite = can(
    "DELETE",
    "/api/favorites/freelancers/:freelancerId",
  );
  const canGetFollowing = can("GET", "/api/following/freelancers");
  const canDiscoverFreelancers = can(
    "GET",
    "/api/following/freelancers/discover",
  );
  const canFollowFreelancer = can(
    "POST",
    "/api/following/freelancers/:freelancerId",
  );
  const canUnfollowFreelancer = can(
    "DELETE",
    "/api/following/freelancers/:freelancerId",
  );
  const canViewFollowingTab = canGetFollowing || canDiscoverFreelancers;
  const canUploadIdentityDoc = can(
    "POST",
    "/api/identity-verifications/documents",
  );
  const canViewIdentityStatus = can(
    "GET",
    "/api/identity-verifications/status",
  );
  const canAiCheck = can("POST", "/api/identity-verifications/ai-check");
  const canLivenessPose = can(
    "POST",
    "/api/identity-verifications/liveness-pose",
  );
  const canViewIdentityTab =
    canViewIdentityStatus ||
    canUploadIdentityDoc ||
    canAiCheck ||
    canLivenessPose;
  const canViewSocialLinks = can("GET", "/api/social-links");
  const canAddSocialLink = can("POST", "/api/social-links");
  const canDeleteSocialLink = can("DELETE", "/api/social-links/:id");

  const requestedTab = searchParams.get("tab");
  const activeTab: TabKey =
    requestedTab === "identity" && canViewIdentityTab
      ? "identity"
      : requestedTab === "company"
      ? "company"
      : requestedTab === "social" && canViewSocialLinks
        ? "social"
        : requestedTab === "favorites" && canViewFavorites
          ? "favorites"
          : requestedTab === "following" && canViewFollowingTab
            ? "following"
            : "personal";

  const [identity, setIdentity] =
    useState<IdentityVerificationStatusType | null>(null);
  const [socialLinks, setSocialLinks] = useState<SocialLinkType[]>([]);
  const queryClient = useQueryClient();
  const favoritesQuery = useQuery({
    queryKey: ["favorite-freelancers", userId],
    queryFn: () => accountProfileApi.getFavorites().then((response) => response.data),
    enabled: canViewFavorites,
  });
  const favorites = favoritesQuery.data ?? [];
  const [freelancers, setFreelancers] = useState<DiscoverFreelancerType[]>([]);
  const [freelancersError, setFreelancersError] = useState<string | null>(null);
  const [freelancerQuery, setFreelancerQuery] = useState("");
  const [freelancerView, setFreelancerView] = useState<
    "discover" | "following"
  >(() => (canDiscoverFreelancers ? "discover" : "following"));

  useEffect(() => {
    if (
      freelancerView === "discover" &&
      !canDiscoverFreelancers &&
      canGetFollowing
    ) {
      setFreelancerView("following");
    } else if (
      freelancerView === "following" &&
      !canGetFollowing &&
      canDiscoverFreelancers
    ) {
      setFreelancerView("discover");
    }
  }, [freelancerView, canDiscoverFreelancers, canGetFollowing]);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<string | null>(null);
  const [profileRevision, setProfileRevision] =
    useState<ProfileRevisionType | null>(null);
  const [profileStrength, setProfileStrength] = useState<number | null>(null);

  // Freelancer profile slide-over sheet
  const [selectedProfileId, setSelectedProfileId] = useState<number | null>(
    null,
  );
  const [selectedProfileData, setSelectedProfileData] = useState<
    | {
        displayName?: string | null;
        avatarUrl?: string | null;
        title?: string | null;
        freelancerId?: number;
      }
    | undefined
  >(undefined);
  const [isProfileSheetOpen, setIsProfileSheetOpen] = useState(false);

  const handleOpenProfile = (
    profileId: number,
    data?: {
      displayName?: string | null;
      avatarUrl?: string | null;
      title?: string | null;
      freelancerId?: number;
    },
  ) => {
    setSelectedProfileId(profileId);
    setSelectedProfileData(data);
    setIsProfileSheetOpen(true);
  };

  // Form states
  const [companyLoadError, setCompanyLoadError] = useState<string | null>(null);
  const [companyError, setCompanyError] = useState<string | null>(null);
  const [publishedCompany, setPublishedCompany] = useState({
    companyName: "", companyDescription: "", website: "",
  });
  const [savedCompany, setSavedCompany] = useState({
    companyName: "",
    companyDescription: "",
    website: "",
  });
  const [companyName, setCompanyName] = useState("");
  const [companyDescription, setCompanyDescription] = useState("");
  const [website, setWebsite] = useState("");
  const [platform, setPlatform] = useState<SocialPlatformType>(
    SocialPlatform.LINKEDIN,
  );
  const [socialUrl, setSocialUrl] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setCompanyLoadError(null);
    setFreelancersError(null);
    try {
      const [
        profileResult,
        linksResult,
        freelancersResult,
        revisionResult,
        identityResult,
      ] = await Promise.allSettled([
        accountProfileApi.getClientProfile(userId),
        canViewSocialLinks
          ? accountProfileApi.getSocialLinks()
          : Promise.resolve({ success: true, data: [] as SocialLinkType[] }),
        canDiscoverFreelancers
          ? accountProfileApi.discoverFreelancers()
          : Promise.resolve({
              success: true,
              data: [] as DiscoverFreelancerType[],
            }),
        profileRevisionApiRequest.getMine("CLIENT"),
        canViewIdentityStatus
          ? accountProfileApi.getIdentityStatus()
          : Promise.resolve(null),
      ]);

      if (profileResult.status === "fulfilled") {
        const profile = profileResult.value.data;
        setPublishedCompany({
          companyName: profile.clientProfile.companyName ?? "",
          companyDescription: profile.clientProfile.companyDescription ?? "",
          website: profile.clientProfile.website ?? "",
        });
        const revision =
          revisionResult.status === "fulfilled"
            ? revisionResult.value.data.revision
            : null;
        const draft =
          revision?.status === "PENDING" || revision?.status === "REJECTED"
            ? revision.proposedData
            : null;
        const company = {
          companyName:
            typeof draft?.companyName === "string"
              ? draft.companyName
              : (profile.clientProfile.companyName ?? ""),
          companyDescription:
            draft && "companyDescription" in draft
              ? String(draft.companyDescription ?? "")
              : (profile.clientProfile.companyDescription ?? ""),
          website:
            draft && "website" in draft
              ? String(draft.website ?? "")
              : (profile.clientProfile.website ?? ""),
        };
        setCompanyName(company.companyName);
        setCompanyDescription(company.companyDescription);
        setWebsite(company.website);
        setSavedCompany(company);
        setProfileStrength(profile.profileCompletionPercent);
        if (linksResult.status !== "fulfilled" && profile.socialLinks) {
          setSocialLinks(profile.socialLinks);
        }
      } else {
        setCompanyLoadError(
          errorMessage(profileResult.reason, t("somethingWentWrong")),
        );
      }

      if (linksResult.status === "fulfilled") {
        setSocialLinks(linksResult.value.data);
      }
      if (freelancersResult.status === "fulfilled") {
        setFreelancers(freelancersResult.value.data);
      } else {
        setFreelancersError(
          errorMessage(freelancersResult.reason, t("somethingWentWrong")),
        );
      }
      if (revisionResult.status === "fulfilled") {
        setProfileRevision(revisionResult.value.data.revision);
      } else {
        setCompanyLoadError(
          errorMessage(revisionResult.reason, t("somethingWentWrong")),
        );
      }
      if (identityResult.status === "fulfilled" && identityResult.value) {
        setIdentity(identityResult.value.data);
      }
    } finally {
      setLoading(false);
    }
  }, [
    userId,
    t,
    canDiscoverFreelancers,
    canViewSocialLinks,
    canViewIdentityStatus,
  ]);

  useEffect(() => {
    void load();
  }, [load]);

  // Sync tab change with URL query parameter
  const handleTabChange = (tab: TabKey) => {
    if (tab === "company" && activeTab === "personal") void load();
    const params = new URLSearchParams(searchParams.toString());
    if (tab === "personal") {
      params.delete("tab");
    } else {
      params.set("tab", tab);
    }
    const query = params.toString() ? `?${params.toString()}` : "";
    router.replace(`/client/profile${query}`, { scroll: false });
  };

  const companyDirty =
    companyName.trim() !== savedCompany.companyName ||
    companyDescription.trim() !== savedCompany.companyDescription ||
    website.trim() !== savedCompany.website;
  const companyNeedsReview = profileStrength !== null && profileStrength < 20;

  const handleSaveCompany = async (event: FormEvent) => {
    event.preventDefault();
    if (
      !canUpdateClientProfile ||
      companyLoadError ||
      pending === "company" ||
      !companyDirty
    )
      return;
    setCompanyError(null);
    const parsed = UpdateClientProfileSchema.safeParse({
      companyName: companyName.trim(),
      companyDescription: companyDescription.trim() || null,
      website: website.trim() || null,
    });
    if (!parsed.success) {
      setCompanyError(t("companyValidationError"));
      return;
    }
    setPending("company");
    try {
      const response = await accountProfileApi.updateClientProfile(parsed.data);
      setSavedCompany({
        companyName: parsed.data.companyName,
        companyDescription: parsed.data.companyDescription ?? "",
        website: parsed.data.website ?? "",
      });
      setCompanyName(parsed.data.companyName);
      setCompanyDescription(parsed.data.companyDescription ?? "");
      setWebsite(parsed.data.website ?? "");
      setProfileRevision(response.data.revision);
      if (!response.data.reviewRequired) {
        setPublishedCompany({
          companyName: parsed.data.companyName,
          companyDescription: parsed.data.companyDescription ?? "",
          website: parsed.data.website ?? "",
        });
        setProfileStrength(response.data.profileStrength);
      }
      toastSuccess({ message: response.data.message });
    } catch (error) {
      setCompanyError(errorMessage(error, t("somethingWentWrong")));
      toastError({ message: errorMessage(error, t("somethingWentWrong")) });
    } finally {
      setPending(null);
    }
  };

  const handleAddSocialLink = async (event: FormEvent) => {
    event.preventDefault();
    const existing = socialLinks.find((item) => item.platform === platform);
    if (existing) {
      toastError({
        message: t("platformAlreadyAdded", {
          platform: platformLabel(platform),
        }),
      });
      return;
    }

    let urlToSubmit = socialUrl.trim();
    if (!urlToSubmit) return;
    if (!/^https?:\/\//i.test(urlToSubmit)) {
      urlToSubmit = `https://${urlToSubmit}`;
    }

    setPending("social");
    try {
      const response = await accountProfileApi.addSocialLink({
        platform,
        url: urlToSubmit,
      });
      setSocialLinks((current) => [...current, response.data]);
      setSocialUrl("");
      // Pick next unused platform
      const allPlatforms = Object.values(SocialPlatform);
      const remaining = allPlatforms.filter(
        (p) =>
          p !== platform && !socialLinks.some((item) => item.platform === p),
      );
      if (remaining.length > 0 && remaining[0]) {
        setPlatform(remaining[0]);
      }
      toastSuccess({ message: t("socialLinkAdded") });
    } catch (error) {
      toastError({ message: errorMessage(error, t("somethingWentWrong")) });
    } finally {
      setPending(null);
    }
  };

  const handleDeleteSocialLink = async (linkId: number) => {
    if (!canDeleteSocialLink || deletingSocialLink) return;
    setDeletingSocialLink(true);
    try {
      await accountProfileApi.deleteSocialLink(linkId);
      setSocialLinks((current) => current.filter((item) => item.id !== linkId));
      toastSuccess({ message: t("socialLinkRemoved") });
      setSocialLinkToDelete(null);
    } catch (error) {
      toastError({ message: errorMessage(error, t("somethingWentWrong")) });
    } finally {
      setDeletingSocialLink(false);
    }
  };

  const handleRemoveFavorite = async (freelancerId: number) => {
    if (!canRemoveFavorite) return;
    setPending(`favorite-${freelancerId}`);
    try {
      await accountProfileApi.removeFavorite(freelancerId);
      queryClient.setQueryData<FavoriteFreelancerType[]>(
        ["favorite-freelancers", userId],
        (current) => current?.filter((item) => item.freelancerId !== freelancerId),
      );
      void queryClient.invalidateQueries({ queryKey: ["favorite-freelancers", userId] });
      toastSuccess({ message: t("favoriteRemoved") });
    } catch (error) {
      toastError({ message: errorMessage(error, t("somethingWentWrong")) });
    } finally {
      setPending(null);
    }
  };

  const handleUnfollowFreelancer = async (freelancerId: number) => {
    if (!canUnfollowFreelancer) return;
    setPending(`following-${freelancerId}`);
    try {
      await accountProfileApi.unfollowFreelancer(freelancerId);
      setFreelancers((current) =>
        current.map((item) =>
          item.freelancerId === freelancerId
            ? { ...item, isFollowing: false }
            : item,
        ),
      );
      toastSuccess({ message: t("unfollowed") });
    } catch (error) {
      toastError({ message: errorMessage(error, t("somethingWentWrong")) });
    } finally {
      setPending(null);
    }
  };

  const handleFollowFreelancer = async (freelancerId: number) => {
    if (!canFollowFreelancer) return;
    setPending(`following-${freelancerId}`);
    try {
      await accountProfileApi.followFreelancer(freelancerId);
      setFreelancers((current) =>
        current.map((item) =>
          item.freelancerId === freelancerId
            ? { ...item, isFollowing: true }
            : item,
        ),
      );
      toastSuccess({ message: t("followed") });
    } catch (error) {
      toastError({ message: errorMessage(error, t("somethingWentWrong")) });
    } finally {
      setPending(null);
    }
  };

  const following = freelancers.filter((item) => item.isFollowing);
  const normalizedFreelancerQuery = freelancerQuery.trim().toLowerCase();
  const visibleFreelancers = freelancers.filter((item) =>
    freelancerView === "following" ? item.isFollowing : !item.isFollowing,
  );
  const filteredFreelancers = normalizedFreelancerQuery
    ? visibleFreelancers.filter((item) =>
        [
          item.profile.displayName,
          item.profile.freelancerProfile.title,
          ...item.profile.freelancerProfile.skills.map(
            (skill) => skill.skill.name,
          ),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(normalizedFreelancerQuery),
      )
    : visibleFreelancers;

  const tabs = [
    { id: "personal" as const, label: t("tabPersonal"), icon: UserCheck },
    { id: "company" as const, label: t("tabCompany"), icon: Building2 },
    ...(canViewIdentityTab
      ? [
          {
            id: "identity" as const,
            label: t("tabIdentity"),
            icon: ShieldCheck,
          },
        ]
      : []),
    ...(canViewSocialLinks
      ? [
          {
            id: "social" as const,
            label: t("tabSocial"),
            icon: Link2,
            count: socialLinks.length,
          },
        ]
      : []),
    ...(canViewFavorites
      ? [
          {
            id: "favorites" as const,
            label: t("tabFavorites"),
            icon: Heart,
            count: favorites.length,
          },
        ]
      : []),
    ...(canViewFollowingTab
      ? [
          {
            id: "following" as const,
            label: t("tabFollowing"),
            icon: UserCheck,
            count: following.length,
          },
        ]
      : []),
  ];

  return (
    <div className="frevia-landing min-h-full bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)]">
      <div className="mx-auto w-full max-w-[1440px] px-4 pt-8 pb-12 sm:px-8 lg:px-10">
        {/* ── Page Header ── */}
        <div className="flex flex-col gap-4 border-b border-[var(--lp-ring)] pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="display-head text-2xl font-semibold tracking-tight text-[var(--lp-fg)] sm:text-3xl">
              {t("pageTitle")}
            </h1>
          </div>
        </div>

        <div className="mx-auto w-full">
          {/* ── Editorial Tab Bar ── */}
          <div className="mt-5">
            {activeTab === "company" && (
              <ProfileReviewStatus
                revision={profileRevision}
                profileStrength={profileStrength}
              />
            )}
          </div>

          <div className="mt-6">
            <div className="grid w-full grid-cols-2 gap-1 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] p-1 sm:flex sm:flex-wrap lg:flex-nowrap">
              {tabs.map((tab) => {
                const isActive = activeTab === tab.id;
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleTabChange(tab.id)}
                    className={`flex flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-none px-3 py-2 font-mono text-[11px] uppercase tracking-[0.06em] transition-all duration-150 ${
                      isActive
                        ? "bg-[var(--lp-surface-alt)] font-semibold text-[var(--lp-accent)]"
                        : "font-medium text-[var(--lp-fg-muted)] hover:bg-[var(--lp-surface-alt)]/60 hover:text-[var(--lp-fg)]"
                    }`}
                  >
                    <Icon className="size-4" />
                    <span>{tab.label}</span>
                    {tab.count !== undefined && tab.count > 0 ? (
                      <span
                        className={`rounded-none px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
                          isActive
                            ? "bg-[var(--lp-accent)]/12 text-[var(--lp-accent)]"
                            : "bg-[var(--lp-fg)]/8 text-[var(--lp-fg-muted)]"
                        }`}
                      >
                        {tab.count}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ── Tab Content ── */}
          <div className="mt-6">
            {loading ? (
              <ProfileOverviewCardSkeleton label={t("loadingSettings")} />
            ) : (
              <AnimatePresence mode="wait">
                {/* 1. Company Profile Tab */}
                {activeTab === "personal" && (
                  <div className="space-y-4">
                    <p className="text-sm text-[var(--lp-fg-sub)]">
                      {t("personalHint")}
                    </p>
                    <GeneralSettings
                      hideFreelancerFields
                      showAppearance={false}
                      accent="blue"
                      onPersonalProfileSaved={() => void load()}
                      personalOverview={(account, onEditPersonal) => (
                        <ClientProfileOverview
                          account={account}
                          company={publishedCompany}
                          socialLinks={socialLinks}
                          revision={profileRevision}
                          companyError={companyLoadError}
                          canEditPersonal={can("PUT", "/api/account-profile") || can("POST", "/api/account-profile/avatar")}
                          canEditCompany={canUpdateClientProfile}
                          canViewSocial={canViewSocialLinks}
                          onEditPersonal={onEditPersonal}
                          onEditCompany={() => handleTabChange("company")}
                          onEditSocial={() => handleTabChange("social")}
                          onRetry={() => void load()}
                        />
                      )}
                    />
                  </div>
                )}
                {activeTab === "company" && (
                  <motion.div
                    key="company"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-6 sm:p-8"
                  >
                    <div className="flex items-center gap-3 border-b border-[var(--lp-ring)] pb-5">
                      <div className="flex size-10 items-center justify-center rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] text-[var(--lp-accent)]">
                        <Building2 className="size-5" />
                      </div>
                      <div>
                        <h2 className="text-base font-semibold text-[var(--lp-fg)]">
                          {t("companyDetails")}
                        </h2>
                        <p className="text-xs text-[var(--lp-fg-muted)]">
                          {t("companyDetailsHint")}
                        </p>
                      </div>
                    </div>

                    {companyLoadError ? (
                      <div
                        role="alert"
                        className="mt-6 space-y-3 text-sm text-destructive"
                      >
                        <p>{companyLoadError}</p>
                        <Button
                          variant="outline"
                          onClick={() => void load()}
                          className="cursor-pointer rounded-none border-[var(--lp-ring)] font-mono text-[11px] uppercase tracking-[0.06em]"
                        >
                          {t("retryCompany")}
                        </Button>
                      </div>
                    ) : (
                      <form
                        className="mt-6 space-y-5"
                        onSubmit={handleSaveCompany}
                      >
                        <p className="text-sm text-[var(--lp-fg-sub)]">
                          {t(
                            profileRevision?.status === "PENDING"
                              ? "companyPendingHint"
                              : companyNeedsReview
                                ? "companyReviewHint"
                                : "companySaveHint",
                          )}
                        </p>
                        {companyError && (
                          <p role="alert" className="text-sm text-destructive">
                            {companyError}
                          </p>
                        )}
                        <div className="space-y-2">
                          <Label
                            htmlFor="company-name"
                            className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em]"
                          >
                            {t("companyName")}{" "}
                            <span className="text-destructive">*</span>
                          </Label>
                          <Input
                            id="company-name"
                            value={companyName}
                            onChange={(e) => setCompanyName(e.target.value)}
                            required
                            disabled={
                              !canUpdateClientProfile || pending === "company"
                            }
                            maxLength={255}
                            placeholder={t("companyNamePlaceholder")}
                            className="h-10 rounded-none border-[var(--lp-ring)] bg-[var(--lp-bg)] px-4 text-xs focus-visible:border-[var(--lp-accent)] focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label
                            htmlFor="company-desc"
                            className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em]"
                          >
                            {t("companyDescription")}
                          </Label>
                          <Textarea
                            id="company-desc"
                            rows={5}
                            value={companyDescription}
                            onChange={(e) =>
                              setCompanyDescription(e.target.value)
                            }
                            disabled={
                              !canUpdateClientProfile || pending === "company"
                            }
                            placeholder={t("companyDescriptionPlaceholder")}
                            className="resize-none rounded-none border-[var(--lp-ring)] bg-[var(--lp-bg)] p-4 text-xs leading-relaxed focus-visible:border-[var(--lp-accent)] focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label
                            htmlFor="company-website"
                            className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em]"
                          >
                            {t("websiteUrl")}
                          </Label>
                          <Input
                            id="company-website"
                            type="url"
                            placeholder={t("websitePlaceholder")}
                            value={website}
                            onChange={(e) => setWebsite(e.target.value)}
                            disabled={
                              !canUpdateClientProfile || pending === "company"
                            }
                            className="h-10 rounded-none border-[var(--lp-ring)] bg-[var(--lp-bg)] px-4 text-xs focus-visible:border-[var(--lp-accent)] focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
                          />
                        </div>

                        {canUpdateClientProfile ? (
                          <div className="flex items-center gap-3 pt-2">
                            <Button
                              type="submit"
                              disabled={
                                pending === "company" ||
                                !companyName.trim() ||
                                !companyDirty
                              }
                              className="cursor-pointer gap-2 rounded-none border border-[#090a0c] bg-[#090a0c] px-6 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white disabled:opacity-50 dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                            >
                              {pending === "company" ? (
                                <Loader2 className="size-4 animate-spin" />
                              ) : null}
                              {t(
                                pending === "company"
                                  ? "savingCompany"
                                  : companyNeedsReview
                                    ? "submitCompanyReview"
                                    : "saveChanges",
                              )}
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              disabled={!companyDirty || pending === "company"}
                              className="cursor-pointer rounded-none font-mono text-[11px] uppercase tracking-[0.06em]"
                              onClick={() => {
                                setCompanyName(savedCompany.companyName);
                                setCompanyDescription(
                                  savedCompany.companyDescription,
                                );
                                setWebsite(savedCompany.website);
                                setCompanyError(null);
                              }}
                            >
                              {t("resetCompany")}
                            </Button>
                          </div>
                        ) : null}
                      </form>
                    )}
                  </motion.div>
                )}

                              {/* 2. Identity Verification Tab */}
              {activeTab === "identity" && canViewIdentityTab && (
                <motion.div
                  key="identity"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-6 sm:p-8"
                >
                  <div
                    className={`grid gap-8 ${
                      canAiCheck || canUploadIdentityDoc
                        ? "lg:grid-cols-[1fr_360px]"
                        : "max-w-xl"
                    }`}
                  >
                    {(canAiCheck || canUploadIdentityDoc) && (
                      <div className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-bg)] p-5 sm:p-6">
                        <h2 className="text-base font-semibold tracking-tight text-[var(--lp-fg)]">
                          {tAccountProfile("aiCheckTitle")}
                        </h2>
                        <p className="mt-1 text-sm text-[var(--lp-fg-muted)]">
                          {tAccountProfile("aiCheckHint")}
                        </p>
                        <IdentityVerificationForm
                          onSubmitted={() => void load()}
                        />
                      </div>
                    )}

                    {canViewIdentityStatus && (
                      <div className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-bg)] p-5 sm:p-6">
                        <h2 className="text-base font-semibold tracking-tight text-[var(--lp-fg)]">
                          {tAccountProfile("verificationStatusTitle")}
                        </h2>
                        <div className="mt-5 space-y-4">
                          <Badge
                            className={
                              identity?.status === VerificationStatus.APPROVED
                                ? "rounded-none border-transparent bg-emerald-600 font-mono text-[10px] uppercase tracking-[0.06em] text-white hover:bg-emerald-600"
                                : "rounded-none font-mono text-[10px] uppercase tracking-[0.06em]"
                            }
                            variant={
                              identity?.status === VerificationStatus.APPROVED
                                ? "default"
                                : "secondary"
                            }
                          >
                            {verificationStatusLabel(identity?.status)}
                          </Badge>
                          {identity?.documents.length ? (
                            <ul className="divide-y divide-[var(--lp-ring)] border-y border-[var(--lp-ring)]">
                              {identity.documents.map((document) => (
                                <li
                                  key={document.id}
                                  className="flex items-center justify-between gap-3 py-3"
                                >
                                  <div>
                                    <p className="font-medium text-[var(--lp-fg)]">
                                      {documentTypeLabel(document.documentType)}
                                    </p>
                                    <p className="font-mono text-xs text-[var(--lp-fg-muted)]">
                                      {format.dateTime(
                                        new Date(document.createdAt),
                                        {
                                          dateStyle: "medium",
                                          timeStyle: "short",
                                        },
                                      )}
                                    </p>
                                    {document.reviewNotes ? (
                                      <p className="mt-1 text-sm text-destructive">
                                        {document.reviewNotes}
                                      </p>
                                    ) : null}
                                  </div>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-xs text-[var(--lp-fg-muted)]">
                              {tAccountProfile("noDocumentsYet")}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}

{/* 2. Social Links Tab */}
                {activeTab === "social" && canViewSocialLinks && (
                  <motion.div
                    key="social"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    className="grid gap-6 lg:grid-cols-[380px_1fr]"
                  >
                    {/* Add link card */}
                    {canAddSocialLink && (
                      <div className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-6 sm:p-7">
                        <div className="flex items-center gap-2.5 border-b border-[var(--lp-ring)] pb-4">
                          <div className="flex size-8 items-center justify-center rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] text-[var(--lp-accent)]">
                            <Plus className="size-4" />
                          </div>
                          <h3 className="font-mono text-xs font-bold uppercase tracking-[0.06em] text-[var(--lp-fg)]">
                            {t("addSocialLink")}
                          </h3>
                        </div>

                        <form
                          className="mt-5 space-y-4"
                          onSubmit={handleAddSocialLink}
                        >
                          <div className="space-y-1.5">
                            <Label className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em]">
                              {t("platform")}
                            </Label>
                            <Select
                              value={platform}
                              onValueChange={(value) =>
                                setPlatform(value as SocialPlatformType)
                              }
                            >
                              <SelectTrigger className="h-10 rounded-none border-[var(--lp-ring)] bg-[var(--lp-bg)] px-4 text-xs sm:text-sm">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent className="rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
                                {Object.values(SocialPlatform).map((val) => {
                                  const alreadyAdded = socialLinks.some(
                                    (item) => item.platform === val,
                                  );
                                  return (
                                    <SelectItem
                                      key={val}
                                      value={val}
                                      disabled={alreadyAdded}
                                    >
                                      <span>{platformLabel(val)}</span>
                                      {alreadyAdded ? (
                                        <span className="ml-1 text-[#686c72] dark:text-[#9a9fa5]">
                                          {t("alreadyAdded")}
                                        </span>
                                      ) : null}
                                    </SelectItem>
                                  );
                                })}
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="space-y-1.5">
                            <Label className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em]">
                              {t("profileUrl")}
                            </Label>
                            <Input
                              type="url"
                              required
                              placeholder="https://..."
                              value={socialUrl}
                              onChange={(e) => setSocialUrl(e.target.value)}
                              className="h-10 rounded-none border-[var(--lp-ring)] bg-[var(--lp-bg)] px-4 text-xs focus-visible:border-[var(--lp-accent)] focus-visible:ring-0 sm:text-sm"
                            />
                          </div>

                          <Button
                            type="submit"
                            disabled={pending === "social" || !socialUrl.trim()}
                            className="w-full cursor-pointer gap-1.5 rounded-none border border-[#090a0c] bg-[#090a0c] py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                          >
                            {pending === "social" ? (
                              <Loader2 className="mr-1 size-3.5 animate-spin" />
                            ) : (
                              <Plus className="mr-1 size-3.5" />
                            )}
                            {t("addLink")}
                          </Button>
                        </form>
                      </div>
                    )}

                    {/* Existing links list */}
                    <div
                      className={`rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-6 sm:p-7 ${canAddSocialLink ? "" : "lg:col-span-2"}`}
                    >
                      <div className="flex items-center justify-between border-b border-[var(--lp-ring)] pb-4">
                        <h3 className="font-mono text-xs font-bold uppercase tracking-[0.06em] text-[var(--lp-fg)]">
                          {t("connectedLinks", { count: socialLinks.length })}
                        </h3>
                      </div>

                      {socialLinks.length === 0 ? (
                        <div className="py-16 text-center">
                          <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] text-[var(--lp-fg-muted)]">
                            <Link2 className="size-5" />
                          </div>
                          <p className="text-xs text-[var(--lp-fg-muted)]">
                            {t("noSocialLinks")}
                          </p>
                        </div>
                      ) : (
                        <ul className="mt-3 divide-y divide-[var(--lp-ring)]">
                          {socialLinks.map((link) => (
                            <li
                              key={link.id}
                              className="flex items-center justify-between gap-3 px-1 py-3"
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <span className="flex size-8 shrink-0 items-center justify-center rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] text-[var(--lp-accent)]">
                                  <Link2 className="size-3.5" />
                                </span>
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-[var(--lp-fg)]">
                                    {platformLabel(link.platform)}
                                  </p>
                                  <a
                                    href={link.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="flex items-center gap-1 truncate text-xs text-[var(--lp-accent)] hover:underline"
                                  >
                                    <span className="truncate">{link.url}</span>
                                    <ExternalLink className="size-2.5 shrink-0 opacity-70" />
                                  </a>
                                </div>
                              </div>
                              {canDeleteSocialLink && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  disabled={deletingSocialLink}
                                  onClick={() =>
                                    setSocialLinkToDelete(link)
                                  }
                                  className="size-8 cursor-pointer rounded-none text-[var(--lp-fg-muted)] hover:bg-destructive/10 hover:text-destructive"
                                  title={t("deleteLink")}
                                >
                                  <Trash2 className="size-4" />
                                </Button>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </motion.div>
                )}

                {/* 3. Favorites Tab */}
                {activeTab === "favorites" && (
                  <motion.div
                    key="favorites"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    className=""
                  >
                    {favoritesQuery.isPending ? (
                      <ClientFavoritesGridSkeleton label={tCommon("loading")} />
                    ) : favoritesQuery.isError ? (
                      <div className="space-y-3 py-12 text-center" role="alert">
                        <p className="text-sm text-destructive">{t("somethingWentWrong")}</p>
                        <Button
                          variant="outline"
                          onClick={() => void favoritesQuery.refetch()}
                          disabled={favoritesQuery.isFetching}
                          className="cursor-pointer rounded-none border-[var(--lp-ring)] font-mono text-[11px] uppercase tracking-[0.06em]"
                        >
                          {tCommon("tryAgain")}
                        </Button>
                      </div>
                    ) : favorites.length === 0 ? (
                      <div className="py-20 text-center">
                        <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] text-[var(--lp-accent)]">
                          <Heart className="size-6" />
                        </div>
                        <h4 className="text-sm font-bold text-[var(--lp-fg)]">
                          {t("noFavoritesTitle")}
                        </h4>
                        <p className="mx-auto mt-1 max-w-sm text-xs text-[var(--lp-fg-muted)]">
                          {t("noFavoritesHint")}
                        </p>
                      </div>
                    ) : (
                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        {favorites.map((favorite) => (
                          <div
                            key={favorite.freelancerId}
                            className="flex flex-col justify-between rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-4 transition-colors hover:border-[var(--lp-accent)]"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div
                                onClick={() =>
                                  handleOpenProfile(favorite.profile.id, {
                                    displayName: favorite.profile.displayName,
                                    avatarUrl: favorite.profile.avatarUrl,
                                    title:
                                      favorite.profile.freelancerProfile.title,
                                    freelancerId: favorite.freelancerId,
                                  })
                                }
                                className="group flex min-w-0 cursor-pointer items-center gap-3"
                              >
                                <Avatar className="size-10 shrink-0 rounded-none border border-[var(--lp-ring)]">
                                  {favorite.profile.avatarUrl ? (
                                    <AvatarImage
                                      src={favorite.profile.avatarUrl}
                                      alt={
                                        favorite.profile.displayName ??
                                        tRole("FREELANCER")
                                      }
                                    />
                                  ) : null}
                                  <AvatarFallback className="rounded-none bg-[var(--lp-surface)] font-mono text-xs font-bold text-[var(--lp-accent)]">
                                    {(
                                      favorite.profile.displayName ??
                                      tRole("FREELANCER")
                                    )
                                      .charAt(0)
                                      .toUpperCase()}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <p className="truncate text-xs font-bold text-[var(--lp-fg)] transition-colors group-hover:text-[var(--lp-accent)] sm:text-sm">
                                      {favorite.profile.displayName ??
                                        tRole("FREELANCER")}
                                    </p>
                                    {favorite.profile.freelancerProfile
                                      .idVerified ? (
                                      <VerifiedBadge size="xs" />
                                    ) : null}
                                  </div>
                                  <p className="truncate text-xs text-[var(--lp-fg-muted)]">
                                    {favorite.profile.freelancerProfile.title ??
                                      tRole("FREELANCER")}
                                  </p>
                                </div>
                              </div>

                              {canRemoveFavorite ? (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  disabled={
                                    pending ===
                                    `favorite-${favorite.freelancerId}`
                                  }
                                  onClick={() =>
                                    handleRemoveFavorite(favorite.freelancerId)
                                  }
                                  className="size-8 shrink-0 cursor-pointer rounded-none text-[var(--lp-fg-muted)] hover:bg-destructive/10 hover:text-destructive"
                                  title={t("removeFromFavorites")}
                                >
                                  <Trash2 className="size-3.5" />
                                </Button>
                              ) : null}
                            </div>

                            {/* Skills */}
                            <div className="mt-3 flex flex-wrap gap-1.5">
                              {favorite.profile.freelancerProfile.skills
                                .slice(0, 3)
                                .map((skill) => (
                                  <span
                                    key={skill.id}
                                    className="rounded-none border border-[var(--lp-accent)]/25 bg-[var(--lp-accent)]/10 px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--lp-accent)]"
                                  >
                                    {skill.skill.name}
                                  </span>
                                ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </motion.div>
                )}

                {/* 4. Following Tab */}
                {activeTab === "following" && (
                  <motion.div
                    key="following"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    aria-labelledby="following-heading"
                  >
                    <div className="border-b border-[var(--lp-ring)] pb-5">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                        <div>
                          <h2
                            id="following-heading"
                            className="text-lg font-semibold tracking-tight text-[var(--lp-fg)]"
                          >
                            {t("networkTitle")}
                          </h2>
                          <p className="mt-1 max-w-xl text-xs leading-relaxed text-[var(--lp-fg-muted)] sm:text-sm">
                            {t("networkHint")}
                          </p>
                        </div>

                        <div className="font-mono text-xs font-medium text-[var(--lp-fg-muted)]">
                          {t.rich("followingLabel", {
                            count: following.length,
                            strong: (chunks) => (
                              <strong className="font-bold text-[var(--lp-fg)]">
                                {chunks}
                              </strong>
                            ),
                          })}
                        </div>
                      </div>

                      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div
                          className="inline-flex w-fit rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] p-1"
                          aria-label={t("filterRelationships")}
                        >
                          {canDiscoverFreelancers && (
                            <button
                              type="button"
                              aria-pressed={freelancerView === "discover"}
                              onClick={() => setFreelancerView("discover")}
                              className={`cursor-pointer rounded-none px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.05em] transition-colors ${
                                freelancerView === "discover"
                                  ? "bg-[var(--lp-surface-alt)] text-[var(--lp-accent)]"
                                  : "text-[var(--lp-fg-muted)] hover:text-[var(--lp-fg)]"
                              }`}
                            >
                              {t("discoverCount", {
                                count: freelancers.filter(
                                  (item) => !item.isFollowing,
                                ).length,
                              })}
                            </button>
                          )}
                          {canGetFollowing && (
                            <button
                              type="button"
                              aria-pressed={freelancerView === "following"}
                              onClick={() => setFreelancerView("following")}
                              className={`cursor-pointer rounded-none px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.05em] transition-colors ${
                                freelancerView === "following"
                                  ? "bg-[var(--lp-surface-alt)] text-[var(--lp-accent)]"
                                  : "text-[var(--lp-fg-muted)] hover:text-[var(--lp-fg)]"
                              }`}
                            >
                              {t("followingTabCount", {
                                count: following.length,
                              })}
                            </button>
                          )}
                        </div>

                        <div className="relative w-full sm:max-w-xs">
                          <label htmlFor="following-search" className="sr-only">
                            {t("searchFreelancers")}
                          </label>
                          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[var(--lp-fg-muted)]" />
                          <Input
                            id="following-search"
                            value={freelancerQuery}
                            onChange={(event) =>
                              setFreelancerQuery(event.target.value)
                            }
                            placeholder={t("searchPlaceholder")}
                            className="h-9 rounded-none border-[var(--lp-ring)] bg-[var(--lp-bg)] pl-9 text-xs focus-visible:border-[var(--lp-accent)] focus-visible:ring-0 sm:text-sm"
                          />
                        </div>
                      </div>
                    </div>

                    {freelancersError ? (
                      <div
                        className="mt-6 rounded-none border border-destructive/25 bg-destructive/5 px-5 py-10 text-center"
                        role="alert"
                      >
                        <p className="text-sm font-bold text-[var(--lp-fg)]">
                          {t("freelancersLoadFailed")}
                        </p>
                        <p className="mx-auto mt-1 max-w-md text-xs text-[var(--lp-fg-muted)]">
                          {freelancersError}
                        </p>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="mt-4 cursor-pointer rounded-none border-[var(--lp-ring)] font-mono text-[11px] uppercase tracking-[0.06em]"
                          onClick={() => void load()}
                        >
                          <RefreshCw className="size-3.5" />
                          {t("tryAgain")}
                        </Button>
                      </div>
                    ) : filteredFreelancers.length === 0 ? (
                      <div className="py-16 text-center" aria-live="polite">
                        <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] text-[var(--lp-accent)]">
                          {normalizedFreelancerQuery ? (
                            <Search className="size-6" />
                          ) : freelancerView === "following" ? (
                            <UserCheck className="size-6" />
                          ) : (
                            <UserPlus className="size-6" />
                          )}
                        </div>
                        <h3 className="text-sm font-bold text-[var(--lp-fg)]">
                          {normalizedFreelancerQuery
                            ? t("noMatchingFreelancers")
                            : freelancerView === "following"
                              ? t("notFollowingAnyone")
                              : t("noNewFreelancers")}
                        </h3>
                        <p className="mx-auto mt-1 max-w-sm text-xs text-[var(--lp-fg-muted)]">
                          {normalizedFreelancerQuery
                            ? t("noMatchHint")
                            : freelancerView === "following"
                              ? t("notFollowingHint")
                              : t("allFollowedHint")}
                        </p>
                        {normalizedFreelancerQuery ? (
                          <Button
                            type="button"
                            variant="link"
                            className="mt-2 cursor-pointer text-[var(--lp-accent)]"
                            onClick={() => setFreelancerQuery("")}
                          >
                            {t("clearSearch")}
                          </Button>
                        ) : freelancerView === "following" ? (
                          <Button
                            type="button"
                            variant="link"
                            className="mt-2 cursor-pointer text-[var(--lp-accent)]"
                            onClick={() => setFreelancerView("discover")}
                          >
                            {t("browseFreelancers")}
                          </Button>
                        ) : null}
                      </div>
                    ) : (
                      <div className="mt-5 grid gap-3 sm:grid-cols-2">
                        {filteredFreelancers.map((freelancer) => {
                          const displayName =
                            freelancer.profile.displayName ??
                            tRole("FREELANCER");
                          const title =
                            freelancer.profile.freelancerProfile.title ??
                            tRole("FREELANCER");
                          const skills =
                            freelancer.profile.freelancerProfile.skills;
                          const isPending =
                            pending === `following-${freelancer.freelancerId}`;

                          return (
                            <article
                              key={freelancer.freelancerId}
                              className="flex min-w-0 flex-col justify-between rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] p-4 transition-colors hover:border-[var(--lp-accent)]"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  handleOpenProfile(freelancer.profile.id, {
                                    displayName,
                                    avatarUrl: freelancer.profile.avatarUrl,
                                    title,
                                    freelancerId: freelancer.freelancerId,
                                  })
                                }
                                className="group flex min-w-0 cursor-pointer items-center gap-3 text-left"
                              >
                                <Avatar className="size-10 shrink-0 rounded-none border border-[var(--lp-ring)]">
                                  {freelancer.profile.avatarUrl ? (
                                    <AvatarImage
                                      src={freelancer.profile.avatarUrl}
                                      alt={displayName}
                                    />
                                  ) : null}
                                  <AvatarFallback className="rounded-none bg-[var(--lp-surface)] font-mono text-xs font-bold text-[var(--lp-accent)]">
                                    {displayName.charAt(0).toUpperCase()}
                                  </AvatarFallback>
                                </Avatar>
                                <span className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="truncate text-xs font-bold text-[var(--lp-fg)] transition-colors group-hover:text-[var(--lp-accent)] sm:text-sm">
                                      {displayName}
                                    </span>
                                    {freelancer.profile.freelancerProfile
                                      .idVerified ? (
                                      <VerifiedBadge size="xs" />
                                    ) : null}
                                  </div>
                                  <span className="block truncate text-xs text-[var(--lp-fg-muted)]">
                                    {title}
                                  </span>
                                </span>
                              </button>

                              <div className="mt-3 flex min-h-5 flex-wrap gap-1.5">
                                {skills.length ? (
                                  skills.slice(0, 3).map((skill) => (
                                    <span
                                      key={skill.id}
                                      className="rounded-none border border-[var(--lp-accent)]/25 bg-[var(--lp-accent)]/10 px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--lp-accent)]"
                                    >
                                      {skill.skill.name}
                                    </span>
                                  ))
                                ) : (
                                  <span className="text-[10px] text-[var(--lp-fg-muted)]">
                                    {t("noSkills")}
                                  </span>
                                )}
                              </div>

                              <div className="mt-4 flex items-center gap-2">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="flex-1 cursor-pointer rounded-none border-[var(--lp-ring)] font-mono text-[11px] uppercase tracking-[0.05em]"
                                  onClick={() =>
                                    handleOpenProfile(freelancer.profile.id, {
                                      displayName,
                                      avatarUrl: freelancer.profile.avatarUrl,
                                      title,
                                      freelancerId: freelancer.freelancerId,
                                    })
                                  }
                                >
                                  {t("viewProfile")}
                                </Button>
                                {freelancer.isFollowing ? (
                                  canUnfollowFreelancer ? (
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      disabled={isPending}
                                      onClick={() =>
                                        void handleUnfollowFreelancer(
                                          freelancer.freelancerId,
                                        )
                                      }
                                      className="cursor-pointer rounded-none border-[var(--lp-accent)]/35 font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--lp-accent)] hover:bg-destructive/10 hover:text-destructive"
                                    >
                                      {isPending ? (
                                        <Loader2 className="size-3.5 animate-spin" />
                                      ) : (
                                        <UserMinus className="size-3.5" />
                                      )}
                                      {t("unfollow")}
                                    </Button>
                                  ) : null
                                ) : canFollowFreelancer ? (
                                  <Button
                                    type="button"
                                    variant="default"
                                    size="sm"
                                    disabled={isPending}
                                    onClick={() =>
                                      void handleFollowFreelancer(
                                        freelancer.freelancerId,
                                      )
                                    }
                                    className="cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] font-mono text-[11px] uppercase tracking-[0.05em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                                  >
                                    {isPending ? (
                                      <Loader2 className="size-3.5 animate-spin" />
                                    ) : (
                                      <UserPlus className="size-3.5" />
                                    )}
                                    {t("follow")}
                                  </Button>
                                ) : null}
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            )}
          </div>
        </div>
      </div>

      {/* Slide-over full freelancer profile sheet */}
      <AlertDialog
        open={socialLinkToDelete !== null}
        onOpenChange={(open) => {
          if (!open && !deletingSocialLink) setSocialLinkToDelete(null);
        }}
      >
        <AlertDialogContent className="rounded-none border border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteLink")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteSocialLinkConfirm", {
                platform: socialLinkToDelete ? platformLabel(socialLinkToDelete.platform) : "",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={deletingSocialLink}
              className="rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15"
            >
              {tCommon("cancel")}
            </AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={deletingSocialLink || !canDeleteSocialLink}
              className="cursor-pointer rounded-none font-mono text-[11px] uppercase tracking-[0.06em]"
              onClick={() => {
                if (socialLinkToDelete) void handleDeleteSocialLink(socialLinkToDelete.id);
              }}
            >
              {deletingSocialLink && <Loader2 className="size-4 animate-spin" />}
              {t("deleteLink")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <FreelancerProfileSheet
        open={isProfileSheetOpen}
        onOpenChange={setIsProfileSheetOpen}
        profileId={selectedProfileId}
        initialData={selectedProfileData}
      />
    </div>
  );
}
