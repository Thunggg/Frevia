"use client";

import {
  ArrowUpRight,
  Building2,
  ExternalLink,
  Globe,
  Pencil,
} from "@/components/icons";
import { ProfileReviewStatus } from "@/components/profile-review-status";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/shadcn/avatar";
import { Badge } from "@repo/ui/components/shadcn/badge";
import { Button } from "@repo/ui/components/shadcn/button";
import type {
  GeneralProfileType,
  ProfileRevisionType,
  SocialLinkType,
} from "@shared/types";
import { useTranslations } from "next-intl";

type Company = {
  companyName: string;
  companyDescription: string;
  website: string;
};

type Props = {
  account: GeneralProfileType;
  company: Company;
  socialLinks: SocialLinkType[];
  revision: ProfileRevisionType | null;
  companyError: string | null;
  canEditPersonal: boolean;
  canEditCompany: boolean;
  canViewSocial: boolean;
  onEditPersonal: () => void;
  onEditCompany: () => void;
  onEditSocial: () => void;
  onRetry: () => void;
};

export function ClientProfileOverview({
  account,
  company,
  socialLinks,
  revision,
  companyError,
  canEditPersonal,
  canEditCompany,
  canViewSocial,
  onEditPersonal,
  onEditCompany,
  onEditSocial,
  onRetry,
}: Props) {
  const t = useTranslations("clientProfileSettings.overview");
  const tProfile = useTranslations("freelancerProfile.overview");
  const tRole = useTranslations("roleName");
  const tPlatform = useTranslations("socialPlatform");
  const name = account.displayName || t("nameFallback");
  const completion = Math.min(
    100,
    Math.max(0, account.profileCompletionPercent),
  );
  const links = socialLinks.filter((link) => /^https?:\/\//i.test(link.url));
  const website = /^https?:\/\//i.test(company.website)
    ? company.website
    : null;
  const panel =
    "min-w-0 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 sm:p-7 dark:border-white/10 dark:bg-[#121416]";

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)]">
      <aside
        className={`${panel} space-y-6`}
        aria-label={tProfile("profileSummary")}
      >
        <div className="flex items-start justify-between gap-4">
          <Avatar className="size-24 rounded-none border border-[#090a0c]/15 dark:border-white/12">
            <AvatarImage src={account.avatarUrl ?? undefined} alt={name} />
            <AvatarFallback className="rounded-none bg-[#0069d3]/10 font-mono text-3xl font-semibold text-[#0069d3] dark:bg-[#388efa]/15 dark:text-[#388efa]">
              {name.slice(0, 1).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          {canEditPersonal && (
            <Button
              size="icon"
              variant="outline"
              onClick={onEditPersonal}
              aria-label={tProfile("editPersonal")}
              className="cursor-pointer rounded-none border-[#090a0c]/15 hover:bg-[#f4f5f7] dark:border-white/15 dark:hover:bg-[#1a1d21]"
            >
              <Pencil className="size-4" aria-hidden="true" />
            </Button>
          )}
        </div>
        <div>
          <h2 className="break-words text-2xl font-semibold tracking-tight text-[#090a0c] dark:text-[#f0f2f5]">
            {name}
          </h2>
          {!!company.companyName && !companyError && (
            <p className="mt-2 break-words text-sm text-[#4b5563] dark:text-[#c7ccd2]">
              {company.companyName}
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
                    ? "rounded-none border border-[#0069d3]/30 bg-[#0069d3]/10 font-mono text-[10px] uppercase tracking-[0.06em] text-[#0069d3] dark:border-[#388efa]/30 dark:bg-[#388efa]/15 dark:text-[#388efa]"
                    : "rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] font-mono text-[10px] uppercase tracking-[0.06em] text-[#686c72] dark:border-white/10 dark:bg-[#1a1d21] dark:text-[#9a9fa5]"
                }
              >
                {tRole.has(role.name) ? tRole(role.name) : role.name}
              </Badge>
            ))}
          </div>
        </div>
        {links.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {links.map((link) => (
              <a
                key={link.id}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] px-2.5 py-2 font-mono text-[11px] font-medium text-[#090a0c] transition-colors hover:border-[#0069d3] hover:text-[#0069d3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:hover:border-[#388efa] dark:hover:text-[#388efa]"
              >
                <ExternalLink className="size-3.5" aria-hidden="true" />
                {tPlatform.has(link.platform)
                  ? tPlatform(link.platform)
                  : link.platform}
              </a>
            ))}
          </div>
        ) : canViewSocial ? (
          <Button
            variant="link"
            className="h-auto cursor-pointer p-0 text-sm text-[#0069D3] dark:text-[#388efa]"
            onClick={onEditSocial}
          >
            {tProfile("addSocialLinks")}{" "}
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Button>
        ) : null}
        <div className="space-y-3 border-t border-[#090a0c]/12 pt-6 dark:border-white/10">
          <div className="flex justify-between gap-3 font-mono text-xs font-medium">
            <span className="uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
              {tProfile("completion")}
            </span>
            <span className="tabular-nums text-[#090a0c] dark:text-[#f0f2f5]">{completion}%</span>
          </div>
          <div
            role="progressbar"
            aria-label={tProfile("completion")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={completion}
            className="h-1.5 overflow-hidden rounded-none bg-[#090a0c]/10 dark:bg-white/10"
          >
            <div
              className="h-full rounded-none bg-[#0069D3] dark:bg-[#388efa]"
              style={{ width: `${completion}%` }}
            />
          </div>
          <p className="text-xs leading-relaxed text-[#686c72] dark:text-[#9a9fa5]">
            {t("completionHint")}
          </p>
          {canEditCompany && (
            <Button
              variant="outline"
              className="mt-1 w-full cursor-pointer rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] hover:bg-[#f4f5f7] dark:border-white/15 dark:hover:bg-[#1a1d21]"
              onClick={onEditCompany}
            >
              {t("editCompany")}{" "}
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      </aside>

      <div className="min-w-0 space-y-6">
        {revision && (
          <ProfileReviewStatus
            revision={revision}
            profileStrength={account.profileCompletionPercent}
          />
        )}
        <section className={`${panel} space-y-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
              {tProfile("about")}
            </h3>
            {canEditPersonal && (
              <Button
                size="sm"
                variant="ghost"
                onClick={onEditPersonal}
                className="cursor-pointer rounded-none font-mono text-[11px] uppercase tracking-[0.06em]"
              >
                <Pencil className="size-3.5" aria-hidden="true" />
                {tProfile("edit")}
              </Button>
            )}
          </div>
          <p className="whitespace-pre-line break-words text-sm leading-7 text-[#4b5563] dark:text-[#c7ccd2]">
            {account.bio || t("aboutEmpty")}
          </p>
        </section>
        <section className={`${panel} space-y-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="flex items-center gap-2.5 font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
              <Building2
                className="size-4 text-[#0069d3] dark:text-[#388efa]"
                aria-hidden="true"
              />
              {t("companyTitle")}
            </h3>
            {canEditCompany && (
              <Button
                size="sm"
                variant="ghost"
                onClick={onEditCompany}
                className="cursor-pointer rounded-none font-mono text-[11px] uppercase tracking-[0.06em]"
              >
                <Pencil className="size-3.5" aria-hidden="true" />
                {tProfile("edit")}
              </Button>
            )}
          </div>
          {companyError ? (
            <div role="alert" className="space-y-3">
              <p className="text-sm text-destructive">{companyError}</p>
              <Button variant="outline" onClick={onRetry}>
                {tProfile("retry")}
              </Button>
            </div>
          ) : (
            <>
              <div>
                <h4 className="break-words text-lg font-semibold">
                  {company.companyName || t("companyEmpty")}
                </h4>
                <p className="mt-3 whitespace-pre-line break-words text-sm leading-7 text-muted-foreground">
                  {company.companyDescription || t("descriptionEmpty")}
                </p>
              </div>
              {website ? (
                <a
                  href={website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start gap-2 border-t border-border pt-4 text-sm text-[#0069D3] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-blue-300"
                >
                  <Globe
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="min-w-0 break-all">
                    {website.replace(/^https?:\/\//i, "").replace(/\/$/, "")}
                  </span>
                  <ArrowUpRight
                    className="mt-0.5 size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                </a>
              ) : (
                <p className="border-t border-border pt-4 text-xs text-muted-foreground">
                  {t("websiteEmpty")}
                </p>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
