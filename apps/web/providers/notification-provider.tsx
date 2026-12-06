"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { io, type Socket } from "socket.io-client";
import { useTranslations } from "next-intl";
import {
  appendMessageToConversationCaches,
  collectConversationMessageKeys,
  conversationKeys,
  removeMessageFromConversationCaches,
} from "@/hooks/use-conversation";
import { useNotificationText } from "@/hooks/use-notification-text";
import { notificationKeys } from "@/hooks/use-notifications";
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
  const notificationText = useNotificationText();
  const queryClient = useQueryClient();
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

  useEffect(() => {
    if (!socketUrl || !currentUserId) return;

    let cancelled = false;
    let activeToken = token;
    let refreshedOnReject = false;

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
      if (forceRefresh || !activeToken) {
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
      refreshedOnReject = false;
      setConnected(true);
    });
    socket.on("disconnect", (reason) => {
      setConnected(false);
      if (reason === "io server disconnect" && !refreshedOnReject) {
        refreshedOnReject = true;
        void connectSockets(true);
      }
    });
    socket.on("connect_error", () => {
      setConnected(false);
      if (!refreshedOnReject) {
        refreshedOnReject = true;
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

      const text = notificationText(
        notification,
        notification.title ?? "Notification",
      );
      toast(text.title || notification.title || "Notification", {
        description: text.message || notification.message || undefined,
        position: "top-right",
        duration: 5000,
      });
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
        if (payload.message.senderId !== currentUserId) {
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
          item.lastMessage?.senderId !== currentUserId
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
    void connectSockets(!activeToken);

    return () => {
      cancelled = true;
      socket.disconnect();
      authSocket.disconnect();
      setConversationSocket(null);
      setConnected(false);
    };
  }, [socketUrl, token, currentUserId, queryClient, notificationText, tChat]);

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
