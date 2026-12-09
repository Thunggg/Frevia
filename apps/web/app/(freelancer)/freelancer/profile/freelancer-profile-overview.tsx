"use client";

import { profileApiRequest } from "@/apiRequests/profile";
import { profileRevisionApiRequest } from "@/apiRequests/profile-revision";
import {
  ArrowUpRight,
  Award,
  BriefcaseBusiness,
  ExternalLink,
  FileText,
  GraduationCap,
  Languages,
  Pencil,
  RefreshCw,
} from "@/components/icons";
import { ProfileReviewStatus } from "@/components/profile-review-status";
import { useActionPermission } from "@/hooks/use-action-permission";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/shadcn/avatar";
import { Badge } from "@repo/ui/components/shadcn/badge";
import { Button } from "@repo/ui/components/shadcn/button";
import { Skeleton } from "@repo/ui/components/shadcn/skeleton";
import type { GeneralProfileType, SocialLinkType } from "@shared/types";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

export type FreelancerProfileOverviewProps = {
  account: GeneralProfileType;
  profileId: number;
  socialLinks: SocialLinkType[];
  onEditPersonal: () => void;
  onEditProfessional: () => void;
  onEditSocial: () => void;
};

const panelClassName =
  "min-w-0 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416] sm:p-7";

function OverviewSection({
  title,
  icon,
  children,
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={panelClassName}>
      <h3 className="mb-5 flex items-center gap-2.5 font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
        <span className="text-[#686c72] dark:text-[#9a9fa5]" aria-hidden="true">
          {icon}
        </span>
        {title}
      </h3>
      {children}
    </section>
  );
}

export function FreelancerProfileOverview({
  account,
  profileId,
  socialLinks,
  onEditPersonal,
  onEditProfessional,
  onEditSocial,
}: FreelancerProfileOverviewProps) {
  const t = useTranslations("freelancerProfile.overview");
  const tRole = useTranslations("roleName");
  const tPlatform = useTranslations("socialPlatform");
  const tAvailability = useTranslations("freelancerProfile.availability");
  const { can, isLoading: permissionsLoading } = useActionPermission();
  const canViewRevision = can("GET", "/api/profile-revisions/me");
  const canDownloadCv = can("GET", "/api/profiles/:id/cv/file");
  const canEditPersonal =
    can("PUT", "/api/account-profile") ||
    can("POST", "/api/account-profile/avatar");
  const canEditProfessional = can("PUT", "/api/profiles/:id");
  const canEditSocial = can("GET", "/api/social-links");
  const { data, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ["freelancer-profile-overview", profileId, canViewRevision],
    enabled: !permissionsLoading,
    staleTime: 0,
    queryFn: async () => {
      const [detail, skills, revision] = await Promise.all([
        profileApiRequest.getProfileDetail(profileId),
        profileApiRequest
          .getSkills(profileId)
          .then((response) => response.data)
          .catch(() => null),
        canViewRevision
          ? profileRevisionApiRequest
              .getMine("FREELANCER")
              .then((response) => ({
                revision: response.data.revision,
                failed: false,
              }))
              .catch(() => ({ revision: null, failed: true }))
          : Promise.resolve({ revision: null, failed: false }),
      ]);
      return { profile: detail.data, skills, ...revision };
    },
  });
  const professional = data?.profile.freelancerProfile;
  const completion = Math.min(
    100,
    Math.max(0, account.profileCompletionPercent),
  );
  const name = account.displayName || t("nameFallback");
  const links = socialLinks.filter((link) => /^https?:\/\//i.test(link.url));
  const availability = data?.profile.availabilityStatus;

  const list = (values: string[] | null | undefined, empty: string) =>
    values?.length ? (
      <ul className="divide-y divide-[#090a0c]/10 dark:divide-white/10">
        {values.map((value, index) => (
          <li
            key={`${index}-${value}`}
            className="whitespace-pre-line break-words py-4 text-sm leading-relaxed text-[#4b5563] first:pt-0 last:pb-0 dark:text-[#c7ccd2]"
          >
            {value}
          </li>
        ))}
      </ul>
    ) : (
      <p className="text-sm leading-relaxed text-[#686c72] dark:text-[#9a9fa5]">{empty}</p>
    );

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)]">
      <aside
        className={`${panelClassName} space-y-6`}
        aria-label={t("profileSummary")}
      >
        <div className="flex items-start justify-between gap-4">
          <Avatar className="size-24 rounded-none border border-[#090a0c]/12 dark:border-white/10">
            <AvatarImage src={account.avatarUrl ?? undefined} alt={name} />
            <AvatarFallback className="rounded-none bg-[#0069d3]/10 font-mono text-3xl font-semibold text-[#0069d3] dark:bg-[#388efa]/15 dark:text-[#388efa]">
              {name.slice(0, 1).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          {canEditPersonal && (
            <Button
              size="icon"
              variant="outline"
              className="rounded-none border-[#090a0c]/15 bg-transparent hover:border-[#0069d3] hover:text-[#0069d3] dark:border-white/12 dark:hover:border-[#388efa] dark:hover:text-[#388efa]"
              onClick={onEditPersonal}
              aria-label={t("editPersonal")}
            >
              <Pencil className="size-4" aria-hidden="true" />
            </Button>
          )}
        </div>
        <div>
          <h2 className="break-words text-2xl font-semibold tracking-tight text-[#090a0c] dark:text-[#f0f2f5]">
            {name}
          </h2>
          {isPending ? (
            <Skeleton className="mt-2 h-4 w-40 rounded-none" />
          ) : (
            <p className="mt-2 break-words text-sm leading-relaxed text-[#4b5563] dark:text-[#c7ccd2]">
              {professional?.title || t("headlineEmpty")}
            </p>
          )}
          <p className="mt-2 break-all font-mono text-xs text-[#686c72] dark:text-[#9a9fa5]">
            {account.email}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {account.roles.map((role) => (
              <Badge
                key={role.name}
                variant="secondary"
                className={
                  role.isPrimary
                    ? "rounded-none border border-[#0069d3]/30 bg-[#0069d3]/10 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[#0069d3] dark:border-[#388efa]/30 dark:bg-[#388efa]/15 dark:text-[#388efa]"
                    : "rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[#4b5563] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#9a9fa5]"
                }
              >
                {tRole.has(role.name) ? tRole(role.name) : role.name}
              </Badge>
            ))}
          </div>
        </div>
        {links.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {links.map((link) => (
              <a
                key={link.id}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] px-2.5 py-2 font-mono text-[11px] font-medium text-[#090a0c] transition-colors hover:border-[#0069d3] hover:text-[#0069d3] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#0069d3] dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:hover:border-[#388efa] dark:hover:text-[#388efa]"
              >
                <ExternalLink className="size-3.5" aria-hidden="true" />
                {tPlatform.has(link.platform)
                  ? tPlatform(link.platform)
                  : link.platform}
              </a>
            ))}
          </div>
        )}
        {canEditSocial && !links.length && (
          <Button
            variant="link"
            className="h-auto p-0 font-mono text-xs uppercase tracking-[0.06em] text-[#0069d3] dark:text-[#388efa]"
            onClick={onEditSocial}
          >
            {t("addSocialLinks")}{" "}
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Button>
        )}
        {canDownloadCv && professional?.cvFileName && (
          <a
            href={`/api/backend/profiles/${profileId}/cv/file`}
            className="flex min-w-0 items-center gap-2 font-mono text-xs font-medium underline underline-offset-4 hover:text-[#0069d3] dark:hover:text-[#388efa]"
          >
            <FileText className="size-4 shrink-0" aria-hidden="true" />
            <span>{t("viewCv")}</span>
          </a>
        )}
        <div className="space-y-3 border-t border-[#090a0c]/12 pt-6 dark:border-white/10">
          <div className="flex justify-between gap-3 font-mono text-[11px] font-medium uppercase tracking-[0.06em]">
            <span className="text-[#686c72] dark:text-[#9a9fa5]">{t("completion")}</span>
            <span className="tabular-nums text-[#090a0c] dark:text-[#f0f2f5]">{completion}%</span>
          </div>
          <div
            role="progressbar"
            aria-label={t("completion")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={completion}
            className="h-1.5 overflow-hidden rounded-none bg-[#f4f5f7] dark:bg-[#1a1d21]"
          >
            <div
              className="h-full rounded-none bg-[#0069d3] dark:bg-[#388efa]"
              style={{ width: `${completion}%` }}
            />
          </div>
          <p className="text-xs leading-relaxed text-[#686c72] dark:text-[#9a9fa5]">
            {t("completionHint")}
          </p>
          {canEditProfessional && (
            <Button
              variant="outline"
              className="mt-1 h-9 w-full cursor-pointer rounded-none border-[#090a0c]/15 bg-transparent font-mono text-[11px] font-medium uppercase tracking-[0.06em] hover:border-[#0069d3] hover:text-[#0069d3] dark:border-white/12 dark:hover:border-[#388efa] dark:hover:text-[#388efa]"
              onClick={onEditProfessional}
            >
              {t("editProfessional")}{" "}
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      </aside>

      <div className="min-w-0 space-y-6" aria-busy={isPending || isFetching}>
        {isPending ? (
          <div
            className={`${panelClassName} space-y-5`}
            role="status"
            aria-label={t("loading")}
          >
            <Skeleton className="h-5 w-28 rounded-none" />
            <Skeleton className="h-4 w-full rounded-none" />
            <Skeleton className="h-4 w-4/5 rounded-none" />
            <Skeleton className="h-4 w-2/3 rounded-none" />
          </div>
        ) : isError ? (
          <div className={panelClassName} role="alert">
            <p className="text-sm text-destructive">{t("loadFailed")}</p>
            <Button
              variant="outline"
              className="mt-4 h-9 rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
              onClick={() => void refetch()}
              disabled={isFetching}
            >
              <RefreshCw
                className={isFetching ? "size-4 animate-spin" : "size-4"}
              />{" "}
              {t("retry")}
            </Button>
          </div>
        ) : data ? (
          <>
            {data.revision && (
              <ProfileReviewStatus
                revision={data.revision}
                profileStrength={account.profileCompletionPercent}
              />
            )}
            {data.failed && (
              <p className="text-sm text-[#686c72] dark:text-[#9a9fa5]" role="status">
                {t("reviewUnavailable")}
              </p>
            )}
            <section className={`${panelClassName} space-y-5`}>
              <div className="flex items-center justify-between gap-4">
                <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">{t("about")}</h3>
                {canEditProfessional && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8 rounded-none font-mono text-[11px] uppercase tracking-[0.06em]"
                    onClick={onEditProfessional}
                  >
                    <Pencil className="size-3.5" aria-hidden="true" />{" "}
                    {t("edit")}
                  </Button>
                )}
              </div>
              <p className="whitespace-pre-line break-words text-sm leading-7 text-[#4b5563] dark:text-[#c7ccd2]">
                {account.bio || t("aboutEmpty")}
              </p>
              {availability && (
                <div className="flex items-center gap-2 border-t border-[#090a0c]/10 pt-4 font-mono text-xs text-[#686c72] dark:border-white/10 dark:text-[#9a9fa5]">
                  <BriefcaseBusiness className="size-4" aria-hidden="true" />
                  {tAvailability(availability)}
                </div>
              )}
            </section>
            <OverviewSection
              title={t("experience")}
              icon={<BriefcaseBusiness className="size-4" />}
            >
              {list(professional?.experience, t("experienceEmpty"))}
            </OverviewSection>
            <OverviewSection
              title={t("skills")}
              icon={<Award className="size-4" />}
            >
              {data.skills === null ? (
                <div className="flex flex-wrap items-center gap-3 text-sm text-[#686c72] dark:text-[#9a9fa5]">
                  {t("skillsFailed")}
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
                    disabled={isFetching}
                    onClick={() => void refetch()}
                  >
                    {t("retry")}
                  </Button>
                </div>
              ) : data.skills.length ? (
                <ul className="flex flex-wrap gap-2">
                  {data.skills.map((item) => (
                    <li key={item.id} className="min-w-0 max-w-full">
                      <Badge
                        variant="outline"
                        className="max-w-full whitespace-normal break-words rounded-none border-[#090a0c]/15 bg-[#f4f5f7] px-3 py-1.5 font-mono text-xs font-medium text-[#090a0c] dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5]"
                      >
                        {item.skill.name}
                      </Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-[#686c72] dark:text-[#9a9fa5]">
                  {t("skillsEmpty")}
                </p>
              )}
            </OverviewSection>
            <OverviewSection
              title={t("education")}
              icon={<GraduationCap className="size-4" />}
            >
              {list(professional?.education, t("educationEmpty"))}
            </OverviewSection>
            {professional?.languages?.length ||
            professional?.certifications?.length ? (
              <div className="grid gap-6 xl:grid-cols-2">
                {!!professional.languages?.length && (
                  <OverviewSection
                    title={t("languages")}
                    icon={<Languages className="size-4" />}
                  >
                    {list(professional.languages, "")}
                  </OverviewSection>
                )}
                {!!professional.certifications?.length && (
                  <OverviewSection
                    title={t("certifications")}
                    icon={<Award className="size-4" />}
                  >
                    {list(professional.certifications, "")}
                  </OverviewSection>
                )}
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
