"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Scale } from "lucide-react";
import { ClientProfileSheet } from "@/components/profile/client-profile-sheet";
import {
  Bell,
  Briefcase,
  CreditCard,
  Eye,
  FileText,
  Heart,
  MessageSquare,
  Star,
  UserRound,
  Users,
} from "@/components/icons";
import {
  DashboardSidebar,
  type DashboardSidebarNavItem,
  type DashboardSidebarProfileLink,
} from "@/components/dashboard-sidebar";
import { useActionPermission } from "@/hooks/use-action-permission";
import { useMe } from "@/hooks/use-auth";
import { useConversations } from "@/hooks/use-conversation";
import { useNotifications } from "@/hooks/use-notifications";

export function ClientSidebar() {
  const t = useTranslations("sidebar");
  const tRole = useTranslations("roleName");
  const { data: me } = useMe();
  const [profileSheetOpen, setProfileSheetOpen] = useState(false);
  const { data: conversations = [] } = useConversations();
  const { can } = useActionPermission();

  const canViewJobs = can("GET", "/api/manage-jobs");
  const canViewContracts = can("GET", "/api/contracts");
  const canViewDisputes = can("GET", "/api/disputes");
  const canViewNotifications = can("GET", "/api/notifications");
  const canViewFavorites = can("GET", "/api/favorites/freelancers");
  const { data: notifications = [] } = useNotifications(canViewNotifications);

  const unreadNotifications = notifications.filter((n) => !n.isRead).length;
  const unreadMessages = (conversations ?? []).reduce(
    (sum, c) => sum + (c.unreadCount || 0),
    0,
  );

  const navItems: DashboardSidebarNavItem[] = [
    ...(canViewJobs
      ? [
          {
            href: "/client/jobs",
            labelKey: "navMyJobs",
            icon: Briefcase,
            matchPrefix: true,
          },
        ]
      : []),
    ...(canViewContracts
      ? [
          {
            href: "/client/contracts",
            labelKey: "navContracts",
            icon: FileText,
            matchPrefix: true,
          },
        ]
      : []),
    ...(canViewDisputes
      ? [
          {
            href: "/client/disputes",
            labelKey: "navDisputes",
            icon: Scale,
            matchPrefix: true,
          },
        ]
      : []),
    {
      href: "/client/payments",
      labelKey: "navBillingPayments",
      icon: CreditCard,
      matchPrefix: true,
    },
    {
      href: "/client/reviews",
      labelKey: "navReviews",
      icon: Star,
      matchPrefix: true,
    },
    {
      href: "/client/conversations",
      labelKey: "navMessages",
      icon: MessageSquare,
      matchPrefix: true,
      badge:
        unreadMessages > 0
          ? unreadMessages > 99
            ? "99+"
            : unreadMessages
          : undefined,
    },
    {
      href: "/forum",
      labelKey: "navForum",
      icon: Users,
      matchPrefix: true,
    },
    ...(canViewNotifications
      ? [
          {
            href: "/client/notifications",
            labelKey: "navNotifications",
            icon: Bell,
            matchPrefix: true,
            badge:
              unreadNotifications > 0
                ? unreadNotifications > 99
                  ? "99+"
                  : unreadNotifications
                : undefined,
          },
        ]
      : []),
  ];

  const profileLinks: DashboardSidebarProfileLink[] = [
    ...(me?.id
      ? [
          {
            onClick: () => setProfileSheetOpen(true),
            label: t("viewPublicProfile"),
            icon: Eye,
          },
        ]
      : []),
    {
      href: "/client/profile",
      label: t("profileSettings"),
      icon: UserRound,
    },
    ...(canViewFavorites
      ? [
          {
            href: "/client/profile?tab=favorites",
            label: t("navFavoriteFreelancers"),
            icon: Heart,
          },
        ]
      : []),
    {
      href: "/client/payments",
      label: t("navBillingPayments"),
      icon: CreditCard,
    },
  ];

  return (
    <>
      <DashboardSidebar
        marketplaceRole="CLIENT"
        roleLabel={tRole("CLIENT")}
        navItems={navItems}
        profileLinks={profileLinks}
      />
      <ClientProfileSheet
        userId={me?.id ?? null}
        open={profileSheetOpen}
        onOpenChange={setProfileSheetOpen}
      />
    </>
  );
}
