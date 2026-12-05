"use client";

import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useActionPermission } from "@/hooks/use-action-permission";
import {
  AlertTriangle,
  Bell,
  Briefcase,
  CheckCheck,
  CheckCircle,
  ChevronRight,
  Clock,
  DollarSign,
  FileCheck,
  FileText,
  Heart,
  Loader2,
  MessageSquare,
  RefreshCw,
  ShieldOff,
  Star,
  Trash2,
  UserPlus,
} from "@/components/icons";
import { Footer } from "@/components/footer";
import { Header, type UserRole } from "@/components/header";
import "@/app/components/home-landing.css";
import { useNotificationText } from "@/hooks/use-notification-text";
import {
  useDeleteNotification,
  useDeleteNotifications,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from "@/hooks/use-notifications";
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
import { Button } from "@repo/ui/components/shadcn/button";
import { Checkbox } from "@repo/ui/components/shadcn/checkbox";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";

function notificationHref(data: unknown): string | null {
  if (!data || typeof data !== "object" || !("href" in data)) return null;
  return typeof data.href === "string" && data.href.startsWith("/")
    ? data.href
    : null;
}

function adaptHref(
  href: string | null,
  embedded?: boolean,
  basePath?: string,
): string | null {
  if (!href) return null;
  if (embedded && basePath && href.startsWith("/conversations")) {
    return href.replace("/conversations", `${basePath}/conversations`);
  }
  return href;
}

function getNotificationIcon(type?: string) {
  switch (type) {
    case "MESSAGE_NEW":
    case "POST_COMMENT":
      return MessageSquare;
    case "POST_LIKE":
      return Heart;
    case "NEW_FOLLOWER":
      return UserPlus;
    case "JOB_ALERT":
      return Briefcase;
    case "PROPOSAL_NEW":
    case "PROPOSAL_ACCEPTED":
      return FileText;
    case "CONTRACT_CREATED":
    case "MILESTONE_COMPLETED":
      return FileCheck;
    case "PAYMENT_RELEASED":
      return DollarSign;
    case "DISPUTE_OPENED":
    case "TASK_OVERDUE":
      return AlertTriangle;
    case "REVIEW_RECEIVED":
    case "REVIEW_RESPONSE_RECEIVED":
      return Star;
    default:
      return Bell;
  }
}

import { NotificationSkeletonList } from "@/components/skeletons/shared-feature-skeletons";

type TabType = "ALL" | "UNREAD" | "READ";

export type NotificationsClientProps = {
  headerRole?: UserRole;
  embedded?: boolean;
  basePath?: string;
};

export function NotificationsClient({
  headerRole = "FREELANCER",
  embedded = false,
  basePath,
}: NotificationsClientProps) {
  const t = useTranslations("notifications");
  const tCommon = useTranslations("common");
  const format = useFormatter();
  const notificationText = useNotificationText();
  const { can } = useActionPermission();
  const canViewNotifications = can("GET", "/api/notifications");
  const canMarkAllRead = can("PATCH", "/api/notifications/read-all");
  const canMarkRead = can("PATCH", "/api/notifications/:id/read");
  const canDeleteNotification = can("DELETE", "/api/notifications/:id");

  const {
    data: notifications = [],
    isLoading,
    isError,
    refetch,
  } = useNotifications(canViewNotifications);

  const formatRelativeTime = (dateString: string): string => {
    try {
      const date = new Date(dateString);
      const diffMs = Date.now() - date.getTime();
      const diffMins = Math.floor(diffMs / (1000 * 60));
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

      if (diffMins < 1) return tCommon("justNow");
      if (diffMins < 60) return tCommon("minutesAgo", { minutes: diffMins });
      if (diffHours < 24) return tCommon("hoursAgo", { hours: diffHours });
      if (diffDays < 7) return tCommon("daysAgo", { days: diffDays });
      return format.dateTime(date, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return dateString;
    }
  };

  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const deleteNotification = useDeleteNotification();
  const deleteNotifications = useDeleteNotifications();
  const [activeTab, setActiveTab] = useState<TabType>("ALL");
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const unreadCount = notifications.filter((item) => !item.isRead).length;
  const readCount = notifications.length - unreadCount;

  const filteredNotifications = notifications.filter((item) => {
    if (activeTab === "UNREAD") return !item.isRead;
    if (activeTab === "READ") return item.isRead;
    return true;
  });

  const visibleIds = filteredNotifications.map((item) => item.id);
  const selectedVisibleIds = visibleIds.filter((id) =>
    selectedIds.includes(id),
  );
  const allVisibleSelected =
    visibleIds.length > 0 && selectedVisibleIds.length === visibleIds.length;
  const someVisibleSelected =
    selectedVisibleIds.length > 0 && !allVisibleSelected;

  const exitSelectionMode = () => {
    setIsSelecting(false);
    setSelectedIds([]);
    setConfirmDeleteOpen(false);
  };

  const toggleSelectId = (id: number) => {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  };

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds((current) =>
        current.filter((id) => !visibleIds.includes(id)),
      );
      return;
    }
    setSelectedIds((current) => Array.from(new Set([...current, ...visibleIds])));
  };

  const handleBulkDelete = () => {
    if (selectedVisibleIds.length === 0) return;
    deleteNotifications.mutate(selectedVisibleIds, {
      onSuccess: ({ deletedCount, failedCount }) => {
        if (failedCount > 0) {
          toastError({ message: t("deleteFailed") });
        } else {
          toastSuccess({
            message: t("deletedMany", { count: deletedCount }),
          });
        }
        exitSelectionMode();
      },
      onError: () => {
        toastError({ message: t("deleteFailed") });
        setConfirmDeleteOpen(false);
      },
    });
  };

  if (!canViewNotifications) {
    const deniedContent = (
      <div className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-8 sm:px-8 lg:px-10 lg:py-10">
        <div className="rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-6 py-14 text-center">
          <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] text-[var(--lp-fg-muted)]">
            <ShieldOff className="size-6" />
          </div>
          <h2 className="text-base font-semibold text-[var(--lp-fg)]">
            {t("loadFailedTitle")}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-[var(--lp-fg-sub)]">
            {t("loadFailedDescription")}
          </p>
        </div>
      </div>
    );

    if (embedded) {
      return (
        <div className="frevia-landing min-h-full bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)]">
          {deniedContent}
        </div>
      );
    }

    return (
      <div className="frevia-landing flex min-h-dvh flex-col bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)]">
        <Header role={headerRole} variant="landing" />
        <main className="flex flex-1 flex-col">{deniedContent}</main>
        <Footer variant="landing" />
      </div>
    );
  }

  const content = (
    <div className="flex-1 bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)]">
      {/* Page Header Band */}
      <section className="border-b border-[var(--lp-ring)] bg-[var(--lp-surface)]">
        <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-8 lg:px-10 lg:py-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="display-head text-2xl sm:text-3xl">
                  {t("title")}
                </h1>
                {unreadCount > 0 && (
                  <span className="inline-flex items-center rounded-none border border-[var(--lp-accent)]/30 bg-[var(--lp-accent-soft)] px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] tabular-nums text-[var(--lp-accent)]">
                    {t("newCount", { count: unreadCount })}
                  </span>
                )}
              </div>
              <p className="mt-1.5 max-w-[65ch] text-sm text-[var(--lp-fg-sub)]">
                {t("description")}
              </p>
            </div>

            {unreadCount > 0 && canMarkAllRead && (
              <Button
                type="button"
                variant="outline"
                disabled={markAllRead.isPending}
                onClick={() =>
                  markAllRead.mutate(undefined, {
                    onSuccess: () =>
                      toastSuccess({ message: t("markedAllRead") }),
                    onError: () =>
                      toastError({ message: t("updateFailed") }),
                  })
                }
                className="h-9 shrink-0 cursor-pointer self-start rounded-none border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] px-4 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--lp-fg)] transition-colors hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)] sm:self-auto"
              >
                {markAllRead.isPending ? (
                  <Loader2 className="size-4 animate-spin text-[var(--lp-accent)]" />
                ) : (
                  <CheckCheck className="size-4 text-[var(--lp-accent)]" />
                )}
                <span>{t("markAllRead")}</span>
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Main Inbox Body */}
      <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-8 lg:px-10 lg:py-8">
        {/* Capsule Filter Bar & Selection Toolbar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--lp-ring)] pb-3">
          <div className="inline-flex max-w-full flex-wrap items-center gap-1.5">
            {(
              [
                { id: "ALL", label: t("tabAll"), count: notifications.length },
                { id: "UNREAD", label: t("tabUnread"), count: unreadCount },
                { id: "READ", label: t("tabRead"), count: readCount },
              ] as const
            ).map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-none border px-3.5 font-mono text-[11px] uppercase tracking-[0.06em] transition-colors ${
                    isActive
                      ? "border-[var(--lp-ring)] bg-[var(--lp-surface)] font-semibold text-[var(--lp-fg)]"
                      : "border-transparent font-medium text-[var(--lp-fg-muted)] hover:text-[var(--lp-fg)]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0 text-[11px] font-semibold tabular-nums leading-tight ${
                      isActive
                        ? "text-[var(--lp-accent)]"
                        : "text-[var(--lp-fg-muted)]"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {canDeleteNotification &&
          !isLoading &&
          filteredNotifications.length > 0 ? (
            isSelecting ? (
              <div className="flex flex-wrap items-center gap-2 rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface)] px-3 py-1.5">
                <label className="flex cursor-pointer items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.04em] text-[var(--lp-fg)] select-none">
                  <Checkbox
                    checked={
                      allVisibleSelected
                        ? true
                        : someVisibleSelected
                          ? "indeterminate"
                          : false
                    }
                    onCheckedChange={toggleSelectAll}
                  />
                  <span>
                    {allVisibleSelected ? t("deselectAll") : t("selectAll")}
                  </span>
                </label>

                <span className="font-mono text-[11px] tabular-nums text-[var(--lp-fg-muted)]">
                  {t("selectedCount", { count: selectedVisibleIds.length })}
                </span>

                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={
                    selectedVisibleIds.length === 0 ||
                    deleteNotifications.isPending
                  }
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="h-7 cursor-pointer rounded-none px-3 font-mono text-[11px] font-medium uppercase tracking-[0.06em]"
                >
                  <Trash2 className="size-3.5" />
                  <span>
                    {t("deleteSelected", {
                      count: selectedVisibleIds.length,
                    })}
                  </span>
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={deleteNotifications.isPending}
                  onClick={exitSelectionMode}
                  className="h-7 cursor-pointer rounded-none px-2.5 font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--lp-fg-muted)] hover:text-[var(--lp-fg)]"
                >
                  {tCommon("cancel")}
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsSelecting(true);
                  setSelectedIds([]);
                }}
                className="h-9 shrink-0 cursor-pointer rounded-none border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] px-4 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--lp-fg)] transition-colors hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
              >
                <CheckCircle className="size-4 text-[var(--lp-accent)]" />
                <span>{t("selectMode")}</span>
              </Button>
            )
          ) : null}
        </div>

        {/* Feed States */}
        {isLoading ? (
          <NotificationSkeletonList />
        ) : isError ? (
          <div className="rounded-none border border-destructive/30 bg-destructive/5 px-6 py-12 text-center">
            <AlertTriangle className="mx-auto size-8 text-destructive" />
            <p className="mt-3 text-base font-semibold text-[var(--lp-fg)]">
              {t("loadFailedTitle")}
            </p>
            <p className="mt-1 text-sm text-[var(--lp-fg-sub)]">
              {t("loadFailedDescription")}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => void refetch()}
              className="mt-5 h-9 cursor-pointer rounded-none border-[var(--lp-ring)] bg-[var(--lp-surface-alt)] px-4 font-mono text-[11px] font-medium uppercase tracking-[0.06em] hover:border-[var(--lp-accent)] hover:text-[var(--lp-accent)]"
            >
              <RefreshCw className="size-3.5" />
              <span>{t("loading").replace("...", "")}</span>
            </Button>
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="rounded-none border border-dashed border-[var(--lp-ring)] bg-[var(--lp-surface)] px-6 py-16 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-none border border-[var(--lp-accent)]/30 bg-[var(--lp-accent-soft)] text-[var(--lp-accent)]">
              <Bell className="size-5" />
            </div>
            <h2 className="mt-4 text-base font-semibold tracking-tight text-[var(--lp-fg)]">
              {activeTab === "UNREAD"
                ? t("caughtUp")
                : activeTab === "READ"
                  ? t("noRead")
                  : t("empty")}
            </h2>
            <p className="mx-auto mt-1 max-w-sm text-sm text-[var(--lp-fg-sub)]">
              {activeTab === "UNREAD"
                ? t("caughtUpDescription")
                : t("emptyDescription")}
            </p>
          </div>
        ) : (
          <MotionConfig reducedMotion="user">
            <div className="divide-y divide-[var(--lp-ring)] overflow-hidden rounded-none border border-[var(--lp-ring)] bg-[var(--lp-surface-alt)]">
              <AnimatePresence initial={false}>
                {filteredNotifications.map((notification, index) => {
                  const rawHref = notificationHref(notification.data);
                  const href = adaptHref(rawHref, embedded, basePath);
                  const Icon = getNotificationIcon(
                    notification.type as string | undefined,
                  );
                  const isUnread = !notification.isRead;
                  const text = notificationText(
                    notification,
                    t("fallbackTitle"),
                  );
                  const isRowDeleting =
                    deleteNotification.isPending &&
                    deleteNotification.variables === notification.id;
                  const isSelected = selectedIds.includes(notification.id);
                  const canClickRow =
                    isSelecting || (isUnread && canMarkRead);

                  return (
                    <motion.div
                      key={notification.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{
                        duration: 0.18,
                        delay: Math.min(index * 0.02, 0.16),
                      }}
                      onClick={() => {
                        if (isSelecting) {
                          toggleSelectId(notification.id);
                          return;
                        }
                        if (isUnread && canMarkRead) {
                          markRead.mutate(notification.id);
                        }
                      }}
                      className={`group relative flex items-start gap-4 border-l-[3px] px-4 py-4 transition-colors sm:px-6 sm:py-5 ${
                        canClickRow ? "cursor-pointer" : ""
                      } ${
                        isSelected
                          ? "border-l-[var(--lp-accent)] bg-[var(--lp-accent-soft)]"
                          : isUnread
                            ? "border-l-[var(--lp-accent)] bg-[var(--lp-accent-soft)]/50 hover:bg-[var(--lp-accent-soft)]"
                            : "border-l-transparent bg-[var(--lp-surface-alt)] hover:bg-[var(--lp-surface)]"
                      }`}
                    >
                      {isSelecting ? (
                        <div
                          className="flex shrink-0 items-center pt-2.5"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() =>
                              toggleSelectId(notification.id)
                            }
                            aria-label={t("selectNotificationAria")}
                          />
                        </div>
                      ) : null}

                      {/* Context Icon */}
                      <div
                        className={`flex size-10 shrink-0 items-center justify-center rounded-none border transition-colors ${
                          isUnread
                            ? "border-[var(--lp-accent)]/30 bg-[var(--lp-accent-soft)] text-[var(--lp-accent)]"
                            : "border-[var(--lp-ring)] bg-[var(--lp-surface)] text-[var(--lp-fg-muted)]"
                        }`}
                      >
                        <Icon className="size-4" />
                      </div>

                      {/* Body Info */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3
                            className={`text-sm leading-snug ${
                              isUnread
                                ? "font-semibold text-[var(--lp-fg)]"
                                : "font-medium text-[var(--lp-fg)]/90"
                            }`}
                          >
                            {text.title}
                          </h3>
                          {isUnread && (
                            <span className="inline-flex items-center rounded-none border border-[var(--lp-accent)]/30 bg-[var(--lp-accent-soft)] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] leading-none text-[var(--lp-accent)]">
                              {t("new")}
                            </span>
                          )}
                        </div>

                        {text.message && (
                          <p className="mt-1 max-w-[72ch] text-sm leading-relaxed text-[var(--lp-fg-sub)]">
                            {text.message}
                          </p>
                        )}

                        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-xs text-[var(--lp-fg-muted)]">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock className="size-3.5 shrink-0" />
                            <time
                              dateTime={new Date(
                                notification.createdAt,
                              ).toISOString()}
                              title={format.dateTime(
                                new Date(notification.createdAt),
                              )}
                            >
                              {formatRelativeTime(
                                new Date(notification.createdAt).toISOString(),
                              )}
                            </time>
                          </span>

                          {href && (
                            <Link
                              href={href}
                              onClick={(event) => {
                                event.stopPropagation();
                                if (isSelecting) {
                                  event.preventDefault();
                                  toggleSelectId(notification.id);
                                  return;
                                }
                                if (isUnread && canMarkRead) {
                                  markRead.mutate(notification.id);
                                }
                              }}
                              className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--lp-accent)] transition-colors hover:underline"
                            >
                              <span>{t("viewDetails")}</span>
                              <ChevronRight className="size-3.5" />
                            </Link>
                          )}
                        </div>
                      </div>

                      {/* Actions */}
                      {!isSelecting && canDeleteNotification ? (
                        <div className="flex shrink-0 items-center gap-1 self-start">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            title={t("delete")}
                            aria-label={t("deleteAria")}
                            disabled={isRowDeleting}
                            onClick={(event) => {
                              event.stopPropagation();
                              deleteNotification.mutate(notification.id, {
                                onSuccess: () =>
                                  toastSuccess({ message: t("deleted") }),
                                onError: () =>
                                  toastError({
                                    message: t("deleteFailed"),
                                  }),
                              });
                            }}
                            className="size-8 cursor-pointer rounded-none text-[var(--lp-fg-muted)] transition-colors hover:bg-destructive/10 hover:text-destructive"
                          >
                            {isRowDeleting ? (
                              <Loader2 className="size-4 animate-spin" />
                            ) : (
                              <Trash2 className="size-4" />
                            )}
                          </Button>
                        </div>
                      ) : null}
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          </MotionConfig>
        )}
      </div>

      <AlertDialog
        open={confirmDeleteOpen}
        onOpenChange={(open) => {
          if (!deleteNotifications.isPending) {
            setConfirmDeleteOpen(open);
          }
        }}
      >
        <AlertDialogContent className="rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteSelectedTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteSelectedDescription", {
                count: selectedVisibleIds.length,
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={deleteNotifications.isPending}
              className="rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
            >
              {tCommon("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              className="rounded-none bg-destructive font-mono text-[11px] uppercase tracking-[0.06em] text-white hover:bg-destructive/90"
              disabled={deleteNotifications.isPending}
              onClick={(event) => {
                event.preventDefault();
                handleBulkDelete();
              }}
            >
              {deleteNotifications.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Trash2 className="size-4" />
              )}
              <span>
                {t("deleteSelected", { count: selectedVisibleIds.length })}
              </span>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );

  if (embedded) {
    return (
      <div className="frevia-landing min-h-full bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)]">
        {content}
      </div>
    );
  }

  return (
    <div className="frevia-landing flex min-h-dvh flex-col bg-[var(--lp-bg)] font-sans text-[var(--lp-fg)]">
      <Header role={headerRole} variant="landing" />
      <main className="flex flex-1 flex-col">{content}</main>
      <Footer variant="landing" />
    </div>
  );
}
