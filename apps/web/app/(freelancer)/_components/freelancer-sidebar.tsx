"use client";

import { useTranslations } from "next-intl";
import { BellRing, Scale } from "lucide-react";
import {
  Bell,
  CreditCard,
  FileCheck,
  FileText,
  MessageSquare,
  Search,
  Tag,
  UserRound,
  Users,
} from "@/components/icons";
import {
  DashboardSidebar,
  type DashboardSidebarNavItem,
  type DashboardSidebarProfileLink,
} from "@/components/dashboard-sidebar";
import { useActionPermission } from "@/hooks/use-action-permission";
import { useConversations } from "@/hooks/use-conversation";
import { useNotifications } from "@/hooks/use-notifications";

export function FreelancerSidebar() {
  const t = useTranslations("sidebar");
  const tRole = useTranslations("roleName");
  const { data: conversations = [] } = useConversations();
  const { can } = useActionPermission();

  const canViewProposals = can("GET", "/api/proposals/my");
  const canViewContracts = can("GET", "/api/contracts");
  const canViewDisputes = can("GET", "/api/disputes");
  const canViewNotifications = can("GET", "/api/notifications");
  const canViewJobAlerts = can("GET", "/api/job-alerts");
  const { data: notifications = [] } = useNotifications(canViewNotifications);

  const unreadNotifications = notifications.filter((n) => !n.isRead).length;
  const unreadMessages = (conversations ?? []).reduce(
    (sum, c) => sum + (c.unreadCount || 0),
    0,
  );

  const navItems: DashboardSidebarNavItem[] = [
    {
      href: "/freelancer/find-work/best-matches",
      labelKey: "navFindWork",
      icon: Search,
      matchPrefix: true,
      exactMatchPaths: ["/freelancer"],
      matchPaths: ["/freelancer/find-work", "/find-work"],
    },
    {
      href: "/freelancer/categories",
      labelKey: "navJobCategories",
      icon: Tag,
      matchPrefix: true,
    },
    ...(canViewJobAlerts
      ? [
          {
            href: "/freelancer/job-alerts",
            labelKey: "navJobAlerts",
            icon: BellRing,
            matchPrefix: true,
          },
        ]
      : []),
    ...(canViewProposals
      ? [
          {
            href: "/freelancer/proposals",
            labelKey: "navMyProposals",
            icon: FileText,
            matchPrefix: true,
          },
        ]
      : []),
    ...(canViewContracts
      ? [
          {
            href: "/freelancer/contracts",
            labelKey: "navContracts",
            icon: FileCheck,
            matchPrefix: true,
          },
        ]
      : []),
    ...(canViewDisputes
      ? [
          {
            href: "/freelancer/disputes",
            labelKey: "navDisputes",
            icon: Scale,
            matchPrefix: true,
          },
        ]
      : []),
    {
      href: "/freelancer/payments",
      labelKey: "navBillingPayments",
      icon: CreditCard,
      matchPrefix: true,
    },
    {
      href: "/freelancer/conversations",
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
            href: "/freelancer/notifications",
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
    {
      href: "/freelancer/profile",
      label: t("profileSettings"),
      icon: UserRound,
    },
    {
      href: "/freelancer/payments",
      label: t("navBillingPayments"),
      icon: CreditCard,
    },
  ];

  return (
    <DashboardSidebar
      marketplaceRole="FREELANCER"
      roleLabel={tRole("FREELANCER")}
      navItems={navItems}
      profileLinks={profileLinks}
    />
  );
}
