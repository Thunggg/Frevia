"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@repo/ui/components/shadcn/sheet";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/shadcn/avatar";
import { Button } from "@repo/ui/components/shadcn/button";
import { VerifiedBadge } from "@/components/verified-badge";
import {
  Award,
  Briefcase,
  Calendar,
  CheckCircle2,
  Code2,
  ExternalLink,
  GraduationCap,
  Languages,
  Loader2,
  MessageSquare,
  Sparkles,
  UserRound,
} from "@/components/icons";
import { FreelancerProfileSheetSkeleton } from "@/components/profile/profile-skeletons";
import { profileApiRequest } from "@/apiRequests/profile";
import { FreelancerReviews } from "./freelancer-reviews";
import { useActionPermission } from "@/hooks/use-action-permission";
import { useCreateConversation } from "@/hooks/use-conversation";
import type {
  FreelancerProfileDetailType,
  FreelancerSkillType,
  PortfolioItemType,
} from "@shared/types";

interface FreelancerProfileSheetProps {
  profileId: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialData?: {
    displayName?: string | null;
    avatarUrl?: string | null;
    title?: string | null;
    freelancerId?: number;
  };
}

type TabType = "overview" | "portfolio" | "qualifications" | "reviews";

export function FreelancerProfileSheet({
  profileId,
  open,
  onOpenChange,
  initialData,
}: FreelancerProfileSheetProps) {
  const router = useRouter();
  const t = useTranslations("freelancerSheet");
  const tRole = useTranslations("roleName");
  const tCommon = useTranslations("common");
  const [activeTab, setActiveTab] = useState<TabType>("overview");
  const [profile, setProfile] = useState<FreelancerProfileDetailType | null>(
    null,
  );
  const [skills, setSkills] = useState<FreelancerSkillType[]>([]);
  const [portfolios, setPortfolios] = useState<PortfolioItemType[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadVersion = useRef(0);

  const { can } = useActionPermission();
  const canCreateConversation = can("POST", "/api/conversations");
  const createConversation = useCreateConversation();
  const [isStartingChat, setIsStartingChat] = useState(false);



  const targetId = profileId ?? initialData?.freelancerId ?? null;
  const hasInitialName = Boolean(initialData?.displayName);
  const fallbackUserId = initialData?.freelancerId;

  const loadData = useCallback(
    async (id: number) => {
      const version = ++loadVersion.current;
      setLoading(true);
      setProfile(null);
      setSkills([]);
      setPortfolios([]);
      setError(null);
      try {
        let activeId = id;
        let profileRes = await profileApiRequest
          .getProfileDetail(activeId)
          .then((res) => ({ ok: true as const, data: res.data }))
          .catch(() => ({ ok: false as const, data: null }));

        const userMismatch =
          profileRes.ok &&
          profileRes.data &&
          fallbackUserId != null &&
          profileRes.data.userId !== fallbackUserId;

        if ((!profileRes.ok || userMismatch) && fallbackUserId) {
          profileRes = await profileApiRequest
            .getProfileDetail(fallbackUserId, "user")
            .then((res) => ({ ok: true as const, data: res.data }))
            .catch(() => ({ ok: false as const, data: null }));
        }

        if (version !== loadVersion.current) return;
        if (profileRes.ok && profileRes.data) {
          setProfile(profileRes.data);
          activeId = profileRes.data.id;
        } else if (!hasInitialName) {
          setError(t("loadFailed"));
        }

        const [skillsRes, portfoliosRes] = await Promise.allSettled([
          profileApiRequest.getSkills(activeId),
          profileApiRequest.getPortfoliosList(activeId),
        ]);

        if (version !== loadVersion.current) return;
        if (skillsRes.status === "fulfilled") {
          setSkills(skillsRes.value.data);
        }

        if (portfoliosRes.status === "fulfilled") {
          setPortfolios(portfoliosRes.value.data);
        }
      } catch {
        if (version === loadVersion.current && !hasInitialName) {
          setError(t("loadUnexpected"));
        }
      } finally {
        if (version === loadVersion.current) setLoading(false);
      }
    },
    [t, hasInitialName, fallbackUserId],
  );

  useEffect(() => {
    if (open && targetId) {
      void loadData(targetId);
      setActiveTab("overview");
    } else if (!open) {
      setProfile(null);
      setSkills([]);
      setPortfolios([]);
      setError(null);
    }
    return () => {
      loadVersion.current += 1;
    };
  }, [open, targetId, loadData]);

  const displayName =
    profile?.displayName || initialData?.displayName || tRole("FREELANCER");
  const title =
    profile?.freelancerProfile?.title ||
    initialData?.title ||
    tRole("FREELANCER");
  const avatarUrl = profile?.avatarUrl || initialData?.avatarUrl || undefined;
  const isOnline = profile?.onlineStatus ?? false;
  const isVerified = profile?.freelancerProfile?.idVerified ?? false;
  const userId = profile?.userId || initialData?.freelancerId;

  const handleMessage = async () => {
    if (!userId) return;
    setIsStartingChat(true);
    try {
      const conv = await createConversation.mutateAsync(userId);
      onOpenChange(false);
      router.push(`/client/conversations/${conv.slug ?? conv.id}`);
    } catch {
      onOpenChange(false);
      router.push(`/client/conversations?userId=${userId}`);
    } finally {
      setIsStartingChat(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        closeLabel={tCommon("close")}
        className="z-50 flex w-full flex-col gap-0 overflow-hidden border-l border-[#090a0c]/15 bg-[#ffffff] p-0 font-sans text-[#090a0c] dark:border-white/12 dark:bg-[#121416] dark:text-[#f0f2f5] sm:max-w-xl md:max-w-2xl"
      >
        {/* Accessible hidden header for screen readers */}
        <SheetHeader className="sr-only">
          <SheetTitle>{t("sheetTitle", { name: displayName })}</SheetTitle>
          <SheetDescription>{t("sheetDescription")}</SheetDescription>
        </SheetHeader>

        {/* Scrollable Container */}
        <div className="flex-1 overflow-y-auto">
          {/* Subtle Clean Header Banner */}
          <div className="relative">
            <div
              className="relative h-28 w-full bg-[#f4f5f7] bg-cover bg-center dark:bg-[#1a1d21] sm:h-32"
              style={
                profile?.coverUrl
                  ? { backgroundImage: `url(${profile.coverUrl})` }
                  : undefined
              }
            />

            {/* Avatar & Quick Actions Row */}
            <div className="relative -mt-10 flex items-end justify-between gap-4 px-6 sm:-mt-12">
              <div className="relative">
                <Avatar className="size-20 rounded-none border-4 border-[#ffffff] bg-[#f4f5f7] dark:border-[#121416] dark:bg-[#1a1d21] sm:size-22">
                  <AvatarImage src={avatarUrl} alt={displayName} />
                  <AvatarFallback className="rounded-none bg-[#f4f5f7] font-mono text-lg font-bold text-[#090a0c] dark:bg-[#1a1d21] dark:text-[#f0f2f5]">
                    {displayName.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                {isOnline && (
                  <span
                    className="absolute right-0 bottom-0 size-3 rounded-none border-2 border-[#ffffff] bg-emerald-500 dark:border-[#121416]"
                    title={t("onlineTitle")}
                  />
                )}
              </div>

              {/* Top Quick Actions */}
              <div className="flex items-center gap-2 pb-1">
                {userId && canCreateConversation ? (
                  <Button
                    size="sm"
                    className="h-8 cursor-pointer gap-1.5 rounded-none border border-[#090a0c] bg-[#090a0c] px-4 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                    disabled={isStartingChat}
                    onClick={() => void handleMessage()}
                  >
                    {isStartingChat ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <MessageSquare className="size-3.5" />
                    )}
                    <span>
                      {isStartingChat ? t("opening") : t("message")}
                    </span>
                  </Button>
                ) : null}
              </div>
            </div>

            {/* Identity Info */}
            <div className="px-6 pt-3 pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold tracking-tight text-[#090a0c] dark:text-[#f0f2f5] sm:text-xl">
                  {displayName}
                </h2>
                {isVerified && <VerifiedBadge size="sm" />}
              </div>

              <p className="mt-0.5 text-xs font-medium text-[#686c72] dark:text-[#9a9fa5] sm:text-sm">
                {title}
              </p>

              <div className="mt-2 flex flex-wrap items-center gap-4 font-mono text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
                {profile?.createdAt && (
                  <span className="flex items-center gap-1">
                    <Calendar className="size-3.5 text-muted-foreground" />
                    {t("joinedYear", {
                      year: new Date(profile.createdAt).getFullYear(),
                    })}
                  </span>
                )}
                {profile?.profileCompletionPercent ? (
                  <span className="flex items-center gap-1">
                    <Sparkles className="size-3.5 text-muted-foreground" />
                    {t("profileCompletion", {
                      percent: profile.profileCompletionPercent,
                    })}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {/* Clean Underline Tab Navigation */}
          <div className="sticky top-0 z-10 border-y border-[#090a0c]/12 bg-[#ffffff]/95 px-6 backdrop-blur-md dark:border-white/10 dark:bg-[#121416]/95">
            <div className="flex items-center gap-6 overflow-x-auto [&>button]:shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab("overview")}
                className={`flex cursor-pointer items-center gap-1.5 border-b-2 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] transition-colors ${
                  activeTab === "overview"
                    ? "border-[#0069D3] text-[#0069D3] dark:border-[#388efa] dark:text-[#388efa]"
                    : "border-transparent text-[#686c72] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:text-[#f0f2f5]"
                }`}
              >
                <UserRound className="size-3.5" />
                <span>{t("tabOverview")}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("portfolio")}
                className={`flex cursor-pointer items-center gap-1.5 border-b-2 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] transition-colors ${
                  activeTab === "portfolio"
                    ? "border-[#0069D3] text-[#0069D3] dark:border-[#388efa] dark:text-[#388efa]"
                    : "border-transparent text-[#686c72] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:text-[#f0f2f5]"
                }`}
              >
                <Briefcase className="size-3.5" />
                <span>{t("tabPortfolio")}</span>
                {portfolios.length > 0 && (
                  <span className="rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#090a0c] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#f0f2f5]">
                    {portfolios.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("qualifications")}
                className={`flex cursor-pointer items-center gap-1.5 border-b-2 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] transition-colors ${
                  activeTab === "qualifications"
                    ? "border-[#0069D3] text-[#0069D3] dark:border-[#388efa] dark:text-[#388efa]"
                    : "border-transparent text-[#686c72] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:text-[#f0f2f5]"
                }`}
              >
                <GraduationCap className="size-3.5" />
                <span>{t("tabQualifications")}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("reviews")}
                className={`cursor-pointer border-b-2 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] transition-colors ${
                  activeTab === "reviews"
                    ? "border-[#0069D3] text-[#0069D3] dark:border-[#388efa] dark:text-[#388efa]"
                    : "border-transparent text-[#686c72] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:text-[#f0f2f5]"
                }`}
              >
                {t("reviews.title")}
              </button>
            </div>
          </div>

          {/* Tab Contents */}
          <div className="p-6">
            {loading ? (
              <FreelancerProfileSheetSkeleton label={t("loadingDetails")} />
            ) : error ? (
              <div className="rounded-none border border-destructive/25 bg-destructive/5 p-5 text-center">
                <p className="text-sm font-medium text-destructive">{error}</p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => targetId && void loadData(targetId)}
                  className="mt-3 cursor-pointer rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/15"
                >
                  {t("tryAgain")}
                </Button>
              </div>
            ) : (
              <>
                {open &&
                  activeTab === "reviews" &&
                  (userId ? (
                    <FreelancerReviews key={userId} userId={userId} />
                  ) : (
                    <p role="alert" className="text-sm text-destructive">
                      {t("reviews.loadFailed")}
                    </p>
                  ))}
                {/* ── Tab: Overview & Skills ── */}
                {activeTab === "overview" && (
                  <div className="space-y-6">
                    {/* Bio */}
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        {t("aboutFreelancer")}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-foreground/90 whitespace-pre-line">
                        {profile?.bio || t("noBio")}
                      </p>
                    </div>

                    {/* Skills */}
                    <div className="pt-2 border-t border-border/60">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        {t("skillsCount", { count: skills.length })}
                      </h3>
                      {skills.length === 0 ? (
                        <p className="mt-2 text-xs text-muted-foreground">
                          {t("noSkills")}
                        </p>
                      ) : (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {skills.map((skill) => (
                            <div
                              key={skill.id}
                              className="inline-flex items-center gap-1.5 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] px-2.5 py-1 text-xs text-[#090a0c] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#f0f2f5]"
                            >
                              <Code2 className="size-3 text-[#686c72] dark:text-[#9a9fa5]" />
                              <span>{skill.skill.name}</span>
                              <span className="font-mono text-[10px] text-[#686c72] dark:text-[#9a9fa5]">
                                {t("level", { level: skill.proficiencyLevel })}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Languages */}
                    {profile?.freelancerProfile?.languages &&
                      profile.freelancerProfile.languages.length > 0 && (
                        <div className="border-t border-[#090a0c]/12 pt-2 dark:border-white/10">
                          <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                            {t("languages")}
                          </h3>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {profile.freelancerProfile.languages.map(
                              (lang, idx) => (
                                <div
                                  key={idx}
                                  className="inline-flex items-center gap-1.5 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] px-2.5 py-1 text-xs text-[#4b5563] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#c7ccd2]"
                                >
                                  <Languages className="size-3 text-[#686c72] dark:text-[#9a9fa5]" />
                                  <span>{lang}</span>
                                </div>
                              ),
                            )}
                          </div>
                        </div>
                      )}
                  </div>
                )}

                {/* ── Tab: Portfolio ── */}
                {activeTab === "portfolio" && (
                  <div className="space-y-4">
                    {portfolios.length === 0 ? (
                      <div className="rounded-none border border-dashed border-[#090a0c]/15 py-14 text-center dark:border-white/15">
                        <Briefcase className="mx-auto size-7 text-[#686c72]/50 dark:text-[#9a9fa5]/50" />
                        <h4 className="mt-2 text-xs font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                          {t("noPortfolioTitle")}
                        </h4>
                        <p className="mt-1 text-xs text-[#686c72] dark:text-[#9a9fa5]">
                          {t("noPortfolioHint")}
                        </p>
                      </div>
                    ) : (
                      <div className="grid gap-3">
                        {portfolios.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-4 transition-colors dark:border-white/10 dark:bg-[#1a1d21]"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <h4 className="text-sm font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                                {item.title}
                              </h4>
                              {item.projectUrl && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  asChild
                                  className="h-7 rounded-none px-2 font-mono text-[11px] uppercase tracking-[0.04em] text-[#0069D3] hover:bg-[#f4f5f7] dark:text-[#388efa] dark:hover:bg-[#121416]"
                                >
                                  <a
                                    href={item.projectUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="flex items-center gap-1"
                                  >
                                    <span>{t("link")}</span>
                                    <ExternalLink className="size-3" />
                                  </a>
                                </Button>
                              )}
                            </div>

                            {item.description && (
                              <p className="mt-1.5 text-xs leading-relaxed text-[#4b5563] dark:text-[#c7ccd2]">
                                {item.description}
                              </p>
                            )}

                            {item.technologies &&
                              item.technologies.length > 0 && (
                                <div className="mt-2.5 flex flex-wrap gap-1.5">
                                  {item.technologies.map((tech, i) => (
                                    <span
                                      key={i}
                                      className="rounded-none border border-[#090a0c]/10 bg-[#f4f5f7] px-2 py-0.5 font-mono text-[10px] font-medium text-[#4b5563] dark:border-white/10 dark:bg-[#121416] dark:text-[#c7ccd2]"
                                    >
                                      {tech}
                                    </span>
                                  ))}
                                </div>
                              )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* ── Tab: Qualifications ── */}
                {activeTab === "qualifications" && (
                  <div className="space-y-6">
                    {/* Education */}
                    <div>
                      <div className="flex items-center gap-1.5">
                        <GraduationCap className="size-4 text-muted-foreground" />
                        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                          {t("education")}
                        </h3>
                      </div>
                      {!profile?.freelancerProfile?.education ||
                      profile.freelancerProfile.education.length === 0 ? (
                        <p className="mt-2 text-xs text-muted-foreground">
                          {t("noEducation")}
                        </p>
                      ) : (
                        <div className="mt-2 divide-y divide-border/60">
                          {profile.freelancerProfile.education.map(
                            (edu, idx) => (
                              <div
                                key={idx}
                                className="py-2.5 flex items-start gap-2.5"
                              >
                                <p className="text-xs text-foreground font-medium leading-relaxed">
                                  {edu}
                                </p>
                              </div>
                            ),
                          )}
                        </div>
                      )}
                    </div>

                    {/* Certifications */}
                    <div className="pt-2 border-t border-border/60">
                      <div className="flex items-center gap-1.5">
                        <Award className="size-4 text-muted-foreground" />
                        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                          {t("certifications")}
                        </h3>
                      </div>
                      {!profile?.freelancerProfile?.certifications ||
                      profile.freelancerProfile.certifications.length === 0 ? (
                        <p className="mt-2 text-xs text-muted-foreground">
                          {t("noCertifications")}
                        </p>
                      ) : (
                        <div className="mt-2 divide-y divide-border/60">
                          {profile.freelancerProfile.certifications.map(
                            (cert, idx) => (
                              <div
                                key={idx}
                                className="py-2.5 flex items-start gap-2.5"
                              >
                                <CheckCircle2 className="size-3.5 text-muted-foreground shrink-0 mt-0.5" />
                                <p className="text-xs text-foreground font-medium leading-relaxed">
                                  {cert}
                                </p>
                              </div>
                            ),
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
