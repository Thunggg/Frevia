"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { io, type Socket } from "socket.io-client";
import { useTranslations } from "next-intl";
import {
  appendMessageToConversationCaches,
  collectConversationMessageKeys,
  conversationKeys,
  removeMessageFromConversationCaches,
} from "@/hooks/use-conversation";
import { useMe } from "@/hooks/use-auth";
import { useNotificationText } from "@/hooks/use-notification-text";
import { notificationKeys } from "@/hooks/use-notifications";
import { profileApiRequest } from "@/apiRequests/profile";
import recommendationApiRequest from "@/apiRequests/recommendation";
import {
  clearStoredJobProgress,
  isCvPanelMounted,
  listPersistedCvParseJobs,
  subscribeAllActiveJobChanges,
  writePersistedActiveJobId,
} from "@/components/matching-progress-bar";
import { ApiFail } from "@/lib/http";
import { toast } from "@repo/ui/components/shadcn/sonner";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@repo/ui/components/shadcn/alert-dialog";
import { Button } from "@repo/ui/components/shadcn/button";
import { Lock, ShieldAlert, LogOut, Loader2 } from "lucide-react";
import type {
  ConversationListItemType,
  DirectMessageType,
  GetConversationsResponseType,
  NotificationItemType,
} from "@shared/types";

type NotificationContextValue = {
  connected: boolean;
  conversationSocket: Socket | null;
};

const NotificationContext = createContext<NotificationContextValue>({
  connected: false,
  conversationSocket: null,
});

export function useNotificationContext() {
  return useContext(NotificationContext);
}

function sortByLastMessage(items: GetConversationsResponseType) {
  return [...items].sort((a, b) => {
    if (a.pinnedAt && b.pinnedAt) {
      return new Date(b.pinnedAt).getTime() - new Date(a.pinnedAt).getTime();
    }
    if (a.pinnedAt) return -1;
    if (b.pinnedAt) return 1;
    const aTime = a.lastMessage?.createdAt ?? a.createdAt;
    const bTime = b.lastMessage?.createdAt ?? b.createdAt;
    return new Date(bTime).getTime() - new Date(aTime).getTime();
  });
}

function isJwtExpiringSoon(jwt: string | null, bufferSeconds = 30): boolean {
  if (!jwt) return true;
  try {
    const parts = jwt.split(".");
    if (parts.length < 2 || !parts[1]) return true;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const decoded = JSON.parse(atob(base64)) as { exp?: number };
    if (typeof decoded.exp !== "number") return false;
    return decoded.exp * 1000 <= Date.now() + bufferSeconds * 1000;
  } catch {
    return true;
  }
}

export function NotificationProvider({
  socketUrl,
  token,
  currentUserId,
  children,
}: {
  socketUrl: string;
  token: string | null;
  currentUserId: number | null;
  children: React.ReactNode;
}) {
  const t = useTranslations("auth.forceLogout");
  const tChat = useTranslations("chat");
  const tNotifications = useTranslations("notifications");
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  const notificationText = useNotificationText();
  const notificationTextRef = useRef(notificationText);
  notificationTextRef.current = notificationText;
  const queryClient = useQueryClient();
  const { data: me } = useMe();
  const effectiveUserId = me?.id ?? currentUserId;
  const recentCvToastsRef = useRef<Map<string, number>>(new Map());
  const [connected, setConnected] = useState(false);
  const [conversationSocket, setConversationSocket] = useState<Socket | null>(
    null,
  );
  const [modalState, setModalState] = useState<{
    isOpen: boolean;
    type: "BANNED" | "SESSION_REVOKED" | "DEFAULT";
    customReason?: string;
  }>({
    isOpen: false,
    type: "DEFAULT",
  });
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const shouldShowCvToast = (dedupeKey: string): boolean => {
    const now = Date.now();
    const map = recentCvToastsRef.current;
    for (const [k, ts] of map.entries()) {
      if (now - ts > 20_000) map.delete(k);
    }
    const prev = map.get(dedupeKey);
    if (prev && now - prev < 20_000) {
      return false;
    }
    map.set(dedupeKey, now);
    return true;
  };

  // Global background CV analysis watcher: guarantees an instant toast notification
  // when AI CV parsing finishes while the user is on ANY other page or tab,
  // even if Socket.IO was reconnecting or missed the event.
  useEffect(() => {
    if (!effectiveUserId) return;

    let cancelled = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    const inFlightJobs = new Set<string>();

    const checkActiveCvJobs = async () => {
      if (cancelled) return;
      const jobs = listPersistedCvParseJobs();
      if (jobs.length === 0) {
        if (pollTimer) {
          clearInterval(pollTimer);
          pollTimer = null;
        }
        return;
      }
      // If user is currently viewing the CV section, MatchingProgressBar handles it directly.
      if (isCvPanelMounted()) return;

      for (const { profileId, storageKey, jobId } of jobs) {
        if (cancelled || inFlightJobs.has(jobId)) continue;
        inFlightJobs.add(jobId);
        try {
          const res = await recommendationApiRequest.getJobProgress(jobId);
          const status = res.data?.status;
          if (cancelled) return;

          if (status === "READY") {
            writePersistedActiveJobId(storageKey, null);
            clearStoredJobProgress(jobId);
            let fileName = "CV.pdf";
            try {
              const draftRes = await profileApiRequest.getCvAnalysis(
                profileId,
                jobId,
              );
              if (draftRes.data?.cvFileName) {
                fileName = draftRes.data.cvFileName;
              }
            } catch {
              // Best-effort hydration; user can still open the review dialog from notification
            }
            void queryClient.invalidateQueries({
              queryKey: notificationKeys.all,
            });
            const dedupeKey = `CV_ANALYSIS_READY:${profileId}`;
            if (!isCvPanelMounted() && shouldShowCvToast(dedupeKey)) {
              const text = notificationTextRef.current(
                {
                  type: "SYSTEM_ANNOUNCEMENT",
                  title: "AI CV analysis completed",
                  message: `AI finished analyzing "${fileName}".`,
                  data: {
                    kind: "CV_ANALYSIS_READY",
                    fileName,
                    profileId,
                    href: "/freelancer/profile?tab=professional&reviewCv=1",
                  },
                },
                "AI CV analysis completed",
              );
              toast.success(text.title, {
                description: text.message || undefined,
                position: "top-right",
                duration: 10_000,
                action: {
                  label: tNotifications("viewDetails"),
                  onClick: () => {
                    routerRef.current.push(
                      "/freelancer/profile?tab=professional&reviewCv=1",
                    );
                  },
                },
              });
            }
          } else if (status === "FAILED") {
            writePersistedActiveJobId(storageKey, null);
            clearStoredJobProgress(jobId);
            void queryClient.invalidateQueries({
              queryKey: notificationKeys.all,
            });
            const dedupeKey = `CV_ANALYSIS_FAILED:${profileId}`;
            if (!isCvPanelMounted() && shouldShowCvToast(dedupeKey)) {
              const text = notificationTextRef.current(
                {
                  type: "SYSTEM_ANNOUNCEMENT",
                  title: "AI CV analysis failed",
                  message: "Unable to analyze CV.",
                  data: {
                    kind: "CV_ANALYSIS_FAILED",
                    fileName: "CV.pdf",
                    profileId,
                    href: "/freelancer/profile?tab=professional",
                  },
                },
                "AI CV analysis failed",
              );
              toast.error(text.title, {
                description: text.message || undefined,
                position: "top-right",
                duration: 8_000,
                action: {
                  label: tNotifications("viewDetails"),
                  onClick: () => {
                    routerRef.current.push("/freelancer/profile?tab=professional");
                  },
                },
              });
            }
          } else if (status === "CANCELLED") {
            writePersistedActiveJobId(storageKey, null);
            clearStoredJobProgress(jobId);
          }
        } catch (err) {
          if (err instanceof ApiFail && err.status === 404) {
            writePersistedActiveJobId(storageKey, null);
            clearStoredJobProgress(jobId);
          }
        } finally {
          inFlightJobs.delete(jobId);
        }
      }
    };

    const ensureWatching = () => {
      if (cancelled) return;
      if (listPersistedCvParseJobs().length === 0) return;
      if (!pollTimer) {
        void checkActiveCvJobs();
        pollTimer = setInterval(() => void checkActiveCvJobs(), 2_500);
      }
    };

    ensureWatching();
    const unsubscribe = subscribeAllActiveJobChanges(ensureWatching);

    return () => {
      cancelled = true;
      unsubscribe();
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
    };
  }, [effectiveUserId, queryClient, tNotifications]);

  useEffect(() => {
    if (!socketUrl || !effectiveUserId) return;

    let cancelled = false;
    let activeToken = token;
    let lastRefreshAt = 0;

    const socket = io(`${socketUrl}/conversations`, {
      transports: ["websocket", "polling"],
      autoConnect: false,
      auth: (cb) => {
        cb({ token: activeToken ?? "" });
      },
    });

    const authSocket = io(`${socketUrl}/auth`, {
      transports: ["websocket", "polling"],
      autoConnect: false,
      auth: (cb) => {
        cb({ token: activeToken ?? "" });
      },
    });

    const connectSockets = async (forceRefresh: boolean) => {
      const needsRefresh =
        forceRefresh || !activeToken || isJwtExpiringSoon(activeToken);
      if (needsRefresh) {
        const now = Date.now();
        if (forceRefresh && now - lastRefreshAt < 4_000) {
          return;
        }
        lastRefreshAt = now;
        try {
          const response = await fetch("/api/auth/socket-token", {
            method: "GET",
            cache: "no-store",
          });
          if (response.ok) {
            const body = (await response.json()) as {
              success?: boolean;
              data?: { token?: string };
            };
            if (!cancelled && body?.success && body?.data?.token) {
              activeToken = body.data.token;
            }
          }
        } catch {
          // Ignore network error; Socket.IO will retry later
        }
      }
      if (!cancelled && activeToken) {
        if (!socket.connected) socket.connect();
        if (!authSocket.connected) authSocket.connect();
      }
    };

    socket.on("connect", () => {
      setConnected(true);
    });
    socket.on("disconnect", (reason) => {
      setConnected(false);
      if (reason === "io server disconnect" || isJwtExpiringSoon(activeToken)) {
        void connectSockets(true);
      }
    });
    socket.on("connect_error", () => {
      setConnected(false);
      void connectSockets(true);
    });
    socket.io.on("reconnect_attempt", () => {
      if (isJwtExpiringSoon(activeToken)) {
        void connectSockets(true);
      }
    });

    socket.on("notification:new", (notification: NotificationItemType) => {
      queryClient.setQueryData<NotificationItemType[]>(
        notificationKeys.all,
        (old) => {
          if (!old) return [notification];
          return [
            notification,
            ...old.filter((item) => item.id !== notification.id),
          ];
        },
      );
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });

      const payload =
        notification.data && typeof notification.data === "object"
          ? (notification.data as Record<string, unknown>)
          : null;
      const kind = typeof payload?.kind === "string" ? payload.kind : null;
      const profileIdNum =
        typeof payload?.profileId === "number" ? payload.profileId : null;

      if (kind === "CV_ANALYSIS_READY" || kind === "CV_ANALYSIS_FAILED") {
        // User is already on the Professional tab — review dialog / inline error opens automatically.
        if (isCvPanelMounted()) {
          return;
        }
        if (profileIdNum) {
          writePersistedActiveJobId(`frevia_cv_parse_job_${profileIdNum}`, null);
          if (!shouldShowCvToast(`${kind}:${profileIdNum}`)) {
            return;
          }
        }
      }

      const text = notificationTextRef.current(
        notification,
        notification.title ?? "Notification",
      );
      const href =
        typeof payload?.href === "string" && payload.href.startsWith("/")
          ? payload.href
          : null;

      const toastOptions = {
        description: text.message || notification.message || undefined,
        position: "top-right" as const,
        duration: href ? 10_000 : 5_000,
        ...(href
          ? {
              action: {
                label: tNotifications("viewDetails"),
                onClick: () => {
                  routerRef.current.push(href);
                },
              },
            }
          : {}),
      };
      const title = text.title || notification.title || "Notification";
      if (kind === "CV_ANALYSIS_READY") {
        toast.success(title, toastOptions);
      } else if (kind === "CV_ANALYSIS_FAILED") {
        toast.error(title, toastOptions);
      } else {
        toast(title, toastOptions);
      }
    });

    authSocket.on(
      "AUTH_FORCE_LOGOUT",
      (payload: { reason?: string; type?: string }) => {
        const isBanned =
          payload?.type === "BANNED" ||
          payload?.reason?.toLowerCase().includes("khóa") ||
          payload?.reason?.toLowerCase().includes("banned");

        const isRevoked =
          payload?.type === "SESSION_REVOKED" ||
          payload?.reason?.toLowerCase().includes("thu hồi") ||
          payload?.reason?.toLowerCase().includes("revoked");

        setModalState({
          isOpen: true,
          type: isBanned ? "BANNED" : isRevoked ? "SESSION_REVOKED" : "DEFAULT",
          customReason: payload?.reason,
        });
      },
    );

    socket.on(
      "message:new",
      (payload: { conversationId: number; message: DirectMessageType }) => {
        appendMessageToConversationCaches(queryClient, payload.message, [
          payload.conversationId,
        ]);
        if (payload.message.senderId !== effectiveUserId) {
          void queryClient.invalidateQueries({
            queryKey: conversationKeys.list(),
          });
        }
      },
    );

    socket.on(
      "message:deleted",
      (payload: { conversationId: number; messageId: number }) => {
        removeMessageFromConversationCaches(
          queryClient,
          payload.conversationId,
          payload.messageId,
        );
        void queryClient.invalidateQueries({
          queryKey: conversationKeys.list(),
        });
      },
    );

    socket.on(
      "conversation:updated",
      (item: ConversationListItemType) => {
        const previousList =
          queryClient.getQueryData<GetConversationsResponseType>(
            conversationKeys.list(),
          );
        const previous = previousList?.find((c) => c.id === item.id);

        queryClient.setQueryData<GetConversationsResponseType>(
          conversationKeys.list(),
          (old) => {
            if (!old) return [item];
            const exists = old.some((c) => c.id === item.id);
            const next = exists
              ? old.map((c) => (c.id === item.id ? item : c))
              : [...old, item];
            return sortByLastMessage(next);
          },
        );

        // Thông báo tin nhắn mới (recipient có unreadCount tăng) trên mọi trang
        if (
          (item.unreadCount ?? 0) > (previous?.unreadCount ?? 0) &&
          item.lastMessage?.senderId !== effectiveUserId
        ) {
          const senderName =
            item.otherUser?.profile?.displayName ||
            tChat("newMessageFallbackTitle");
          toast(senderName, {
            description:
              item.lastMessage?.message?.slice(0, 80) ||
              tChat("newMessageFallbackBody"),
            position: "top-right",
            duration: 5000,
          });

          // Có tin nhắn mới -> làm mới danh sách thông báo trên chuông/trang notifications
          void queryClient.invalidateQueries({
            queryKey: notificationKeys.all,
          });
        }

        const keysToInvalidate = collectConversationMessageKeys(
          queryClient,
          item.id,
          [item.slug],
        );
        keysToInvalidate.forEach((key) => {
          void queryClient.invalidateQueries({
            queryKey: conversationKeys.messages(key),
          });
        });
      },
    );

    socket.on(
      "conversation:hidden",
      (payload: { conversationId: number }) => {
        queryClient.setQueryData<GetConversationsResponseType>(
          conversationKeys.list(),
          (old) => {
            if (!old) return old;
            return old.filter((c) => c.id !== payload.conversationId);
          },
        );
      },
    );

    setConversationSocket(socket);
    void connectSockets(!activeToken || isJwtExpiringSoon(activeToken));

    return () => {
      cancelled = true;
      socket.disconnect();
      authSocket.disconnect();
      setConversationSocket(null);
      setConnected(false);
    };
  }, [
    socketUrl,
    token,
    effectiveUserId,
    queryClient,
    tChat,
    tNotifications,
  ]);

  const handleConfirmLogout = async () => {
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Bỏ qua lỗi mạng nếu có
    } finally {
      window.location.href = "/login";
    }
  };

  const modalTitle =
    modalState.type === "BANNED"
      ? t("bannedTitle")
      : modalState.type === "SESSION_REVOKED"
        ? t("revokedTitle")
        : t("defaultTitle");

  const modalDescription =
    modalState.type === "BANNED"
      ? t("bannedDescription")
      : modalState.type === "SESSION_REVOKED"
        ? t("revokedDescription")
        : modalState.customReason || t("defaultDescription");

  return (
    <NotificationContext.Provider value={{ connected, conversationSocket }}>
      {children}

      <AlertDialog open={modalState.isOpen}>
        <AlertDialogContent
          className="max-w-md rounded-none border-[#090a0c]/15 bg-[#ffffff] p-7 shadow-[0_24px_60px_-16px_rgba(9,10,12,0.2)] dark:border-white/12 dark:bg-[#121416] dark:shadow-[0_24px_60px_-16px_rgba(0,0,0,0.7)] sm:max-w-md"
          onEscapeKeyDown={(e) => e.preventDefault()}
        >
          <AlertDialogHeader className="flex flex-col items-center gap-3 text-center sm:items-center sm:text-center">
            <div
              className={`flex size-12 items-center justify-center rounded-none border ${
                modalState.type === "BANNED"
                  ? "border-[#e7000b]/25 bg-[#e7000b]/10 text-[#e7000b] dark:border-[#ff6467]/30 dark:bg-[#ff6467]/12 dark:text-[#ff6467]"
                  : "border-amber-600/25 bg-amber-600/10 text-amber-700 dark:border-amber-400/30 dark:bg-amber-400/12 dark:text-amber-300"
              }`}
            >
              {modalState.type === "BANNED" ? (
                <Lock className="size-5" />
              ) : (
                <ShieldAlert className="size-5" />
              )}
            </div>
            <AlertDialogTitle className="text-xl font-medium tracking-[-0.02em] text-[#090a0c] dark:text-[#f0f2f5]">
              {modalTitle}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-relaxed text-[#686c72] dark:text-[#9a9fa5]">
              {modalDescription}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter className="mt-5 sm:justify-center">
            <Button
              variant={modalState.type === "BANNED" ? "destructive" : "default"}
              className={`h-10 w-full rounded-none font-medium gap-2 sm:w-auto min-w-40 ${
                modalState.type === "BANNED"
                  ? "bg-[#e7000b] text-white hover:bg-[#c80009] dark:bg-[#ff6467] dark:text-[#090a0c]"
                  : "border border-[#090a0c] bg-[#090a0c] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
              }`}
              onClick={handleConfirmLogout}
              disabled={isLoggingOut}
            >
              {isLoggingOut ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  {t("processing")}
                </>
              ) : (
                <>
                  <LogOut className="size-4" />
                  {t("logoutButton")}
                </>
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </NotificationContext.Provider>
  );
}
