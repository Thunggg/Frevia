"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { accountProfileApi } from "@/apiRequests/account-profile";
import { ClientProfileSheetSkeleton } from "@/components/profile/profile-skeletons";
import { Building2, ExternalLink, Globe2 } from "@/components/icons";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/shadcn/avatar";
import { Button } from "@repo/ui/components/shadcn/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@repo/ui/components/shadcn/sheet";

/**
 * Slide-over editorial sheet displaying a Client's public company profile and social links.
 * Shared across Freelancer (Find Clients, Job Detail) and Client (Contract Detail, Sidebar preview).
 */
export function ClientProfileSheet({
  userId,
  open,
  onOpenChange,
}: {
  userId: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("clientProfilePublic");
  const common = useTranslations("common");
  const role = useTranslations("roleName");
  const socialLabel = useTranslations("socialPlatform");
  const query = useQuery({
    queryKey: ["client-profile", userId],
    queryFn: async () => {
      if (userId === null) throw new Error("Missing client ID");
      return (await accountProfileApi.getClientProfile(userId)).data;
    },
    enabled: open && userId !== null,
    staleTime: 30_000,
  });
  const profile = query.data;
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        closeLabel={common("close")}
        className="flex w-full flex-col gap-0 overflow-hidden rounded-none border-l border-[#090a0c]/12 bg-[#ffffff] p-0 font-sans text-[#090a0c] dark:border-white/10 dark:bg-[#090a0c] dark:text-[#f0f2f5] sm:max-w-xl md:max-w-2xl"
      >
        <SheetHeader className="border-b border-[#090a0c]/12 bg-[#f4f5f7] px-6 py-5 pr-12 text-left dark:border-white/10 dark:bg-[#121416]">
          <SheetTitle className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
            {t("breadcrumb")}
          </SheetTitle>
          <SheetDescription className="text-xs text-[#686c72] dark:text-[#9a9fa5]">
            {t("companyDetails")}
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {query.isPending ? (
            <ClientProfileSheetSkeleton label={t("breadcrumb")} />
          ) : query.isError || !profile ? (
            <div role="alert" className="space-y-4 p-8 text-center">
              <p className="text-sm text-[#686c72] dark:text-[#9a9fa5]">
                {t("loadFailed")}
              </p>
              <Button
                variant="outline"
                className="h-9 cursor-pointer rounded-none border-[#090a0c]/15 bg-transparent font-mono text-[11px] uppercase tracking-[0.06em] hover:border-[#0069d3] hover:text-[#0069d3] dark:border-white/12"
                onClick={() => void query.refetch()}
              >
                {t("tryAgain")}
              </Button>
            </div>
          ) : (
            <div className="space-y-5 p-6">
              <section className="space-y-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416]">
                <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#686c72] dark:text-[#9a9fa5]">
                  {t("clientContact")}
                </h2>
                <div className="flex items-center gap-3.5">
                  <Avatar className="size-16 rounded-none border border-[#090a0c]/12 dark:border-white/10">
                    <AvatarImage
                      src={profile.avatarUrl ?? undefined}
                      alt={profile.displayName ?? role("CLIENT")}
                    />
                    <AvatarFallback className="rounded-none bg-[#0069d3]/10 font-mono text-base font-semibold text-[#0069d3] dark:bg-[#388efa]/15 dark:text-[#388efa]">
                      {profile.displayName?.charAt(0) ?? "?"}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <h3 className="text-lg font-semibold tracking-tight text-[#090a0c] dark:text-[#f0f2f5]">
                      {profile.displayName ?? role("CLIENT")}
                    </h3>
                    <p className="font-mono text-[11px] uppercase tracking-[0.04em] tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
                      {t("memberSince", {
                        year: new Date(profile.createdAt).getFullYear(),
                      })}
                    </p>
                  </div>
                </div>
                {profile.bio && (
                  <p className="whitespace-pre-wrap break-words text-sm leading-6 text-[#4b5563] dark:text-[#c7ccd2]">
                    {profile.bio}
                  </p>
                )}
              </section>
              <section className="space-y-4 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416]">
                <div className="flex items-center gap-3">
                  <Building2 className="size-5 shrink-0 text-[#0069d3] dark:text-[#388efa]" />
                  <h2 className="break-words text-lg font-semibold tracking-tight text-[#090a0c] dark:text-[#f0f2f5]">
                    {profile.clientProfile.companyName ||
                      t("companyNameMissing")}
                  </h2>
                </div>
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                  {t("aboutCompany")}
                </h3>
                <p className="whitespace-pre-wrap break-words text-sm leading-6 text-[#4b5563] dark:text-[#c7ccd2]">
                  {profile.clientProfile.companyDescription ||
                    t("noDescription")}
                </p>
                {profile.clientProfile.website ? (
                  <a
                    href={profile.clientProfile.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 font-mono text-xs font-medium text-[#0069d3] hover:underline dark:text-[#388efa]"
                  >
                    <Globe2 className="size-4" />
                    {t("website")}
                    <ExternalLink className="size-3.5" />
                  </a>
                ) : (
                  <p className="text-sm text-[#686c72] dark:text-[#9a9fa5]">
                    {t("websiteMissing")}
                  </p>
                )}
              </section>
              <section className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416]">
                <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#686c72] dark:text-[#9a9fa5]">
                  {t("socialLinks")}
                </h2>
                {profile.socialLinks.length ? (
                  <ul className="mt-3 divide-y divide-[#090a0c]/10 dark:divide-white/10">
                    {profile.socialLinks.map((link) => (
                      <li key={link.id}>
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-3 py-3 text-sm font-medium text-[#0069d3] hover:underline dark:text-[#388efa]"
                        >
                          {socialLabel(link.platform)}
                          <ExternalLink className="size-3.5" />
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-[#686c72] dark:text-[#9a9fa5]">
                    {t("noSocialLinks")}
                  </p>
                )}
              </section>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
