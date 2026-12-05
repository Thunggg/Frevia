"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useActionPermission } from "@/hooks/use-action-permission";
import { notificationKeys } from "@/hooks/use-notifications";
import {
  appendMessageToConversationCaches,
  removeMessageFromConversationCaches,
  useConversationDetail,
  useConversationMessages,
  useConversations,
  useDeleteConversationMessage,
  useMarkConversationRead,
  useSendConversationMessage,
  useUploadConversationFile,
} from "@/hooks/use-conversation";
import { useConversationSocketContext } from "./conversation-socket-context";
import { EmojiPicker } from "./emoji-picker";
import {
  Avatar,
  AvatarImage,
  AvatarFallback,
} from "@repo/ui/components/shadcn/avatar";
import { ChatMessagesSkeleton } from "./chat-skeleton";
import { toastError } from "@repo/ui/components/shadcn/toast";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Download,
  FileText,
  Loader2,
  Paperclip,
  Send,
  Trash2,
} from "@/components/icons";
import type { DirectMessageType, MessageAttachmentType } from "@shared/types";

const MAX_FILE_SIZE = 25 * 1024 * 1024;

function formatFileSize(bytes: number | null): string {
  if (bytes == null) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isImageType(fileType: string | null): boolean {
  return Boolean(fileType && fileType.startsWith("image/"));
}

function isEmojiOnly(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  const stripped = trimmed.replace(/\u200d/g, "").replace(/\ufe0f/g, "");
  if (!stripped) return true;
  return /^[\p{Extended_Pictographic}\p{Emoji_Component}\s#*+\d]+$/u.test(
    stripped,
  );
}

type ChatViewProps = {
  conversationId?: number;
  conversationSlug?: string;
  currentUserId: number | null;
};

export function ChatView({
  conversationId: propConversationId,
  conversationSlug,
  currentUserId,
}: ChatViewProps) {
  const t = useTranslations("chat");
  const tCommon = useTranslations("common");
  const format = useFormatter();
  const queryClient = useQueryClient();
  const { can, isLoading: isPermissionLoading } = useActionPermission();
  const canViewConversation = can("GET", "/api/conversations/:id");
  const canViewMessages = can("GET", "/api/conversations/:id/messages");
  const canSendMessage = can("POST", "/api/conversations/:id/messages");
  const canUploadFile = can("POST", "/api/conversations/:id/files");
  const canMarkRead = can("PATCH", "/api/conversations/:id/read");
  const canDeleteMessage = can(
    "DELETE",
    "/api/conversations/:id/messages/:messageId",
  );

  const { socket, connected } = useConversationSocketContext();
  const { data: conversations } = useConversations();

  // Find conversation from list by slug or id
  const conversationFromList = conversations?.find((c) =>
    conversationSlug
      ? c.slug === conversationSlug || String(c.id) === conversationSlug
      : c.id === propConversationId,
  );

  const targetIdOrSlug = conversationSlug ?? propConversationId;
  const { data: conversationDetail } = useConversationDetail(
    !conversationFromList && targetIdOrSlug ? targetIdOrSlug : null,
    canViewConversation,
  );

  const conversation = conversationFromList ?? conversationDetail;
  const conversationId =
    conversation?.id ??
    (typeof targetIdOrSlug === "number"
      ? targetIdOrSlug
      : Number(targetIdOrSlug) || 0);

  const { data: messages, isLoading } = useConversationMessages(
    conversation?.id ?? targetIdOrSlug ?? 0,
    canViewMessages,
  );
  const restSend = useSendConversationMessage();
  const { mutate: markConversationRead } = useMarkConversationRead();
  const restDelete = useDeleteConversationMessage();
  const uploadFile = useUploadConversationFile();

  const [input, setInput] = useState("");
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [otherTyping, setOtherTyping] = useState(false);
  const [uploading, setUploading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastMarkedRef = useRef<string | null>(null);
  const otherTypingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const typingStopTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const otherUser = conversation?.otherUser;

  const formatMessageTime = (createdAt: string | Date): string =>
    format.dateTime(new Date(createdAt), {
      hour: "numeric",
      minute: "2-digit",
    });

  useEffect(() => {
    if (!conversationId || !canMarkRead) return;
    const mode = socket && connected ? "ws" : "rest";
    const markKey = `${conversationId}:${mode}`;
    if (lastMarkedRef.current === markKey) return;
    lastMarkedRef.current = markKey;

    if (socket && connected) {
      socket.emit("message:read", { conversationId });
      // Đọc hội thoại -> thông báo tin nhắn mới của hội thoại này hết chưa đọc
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    } else {
      markConversationRead(conversationId);
    }
  }, [
    socket,
    connected,
    conversationId,
    markConversationRead,
    canMarkRead,
    queryClient,
  ]);

  useEffect(() => {
    if (!socket || !canMarkRead) return;

    const handler = (payload: {
      conversationId: number;
      message: DirectMessageType;
    }) => {
      if (
        payload.conversationId === conversationId &&
        payload.message.senderId !== currentUserId
      ) {
        socket.emit("message:read", { conversationId });
      }
    };

    socket.on("message:new", handler);
    return () => {
      socket.off("message:new", handler);
    };
  }, [socket, conversationId, currentUserId, canMarkRead]);

  useEffect(() => {
    if (!socket) return;

    setOtherTyping(false);
    if (otherTypingTimeoutRef.current) {
      clearTimeout(otherTypingTimeoutRef.current);
    }

    const handler = (payload: {
      conversationId: number;
      isTyping: boolean;
    }) => {
      if (payload.conversationId !== conversationId) return;

      if (payload.isTyping) {
        setOtherTyping(true);
        if (otherTypingTimeoutRef.current) {
          clearTimeout(otherTypingTimeoutRef.current);
        }
        otherTypingTimeoutRef.current = setTimeout(
          () => setOtherTyping(false),
          5000,
        );
      } else {
        setOtherTyping(false);
        if (otherTypingTimeoutRef.current) {
          clearTimeout(otherTypingTimeoutRef.current);
        }
      }
    };

    socket.on("typing", handler);
    return () => {
      socket.off("typing", handler);
      if (otherTypingTimeoutRef.current) {
        clearTimeout(otherTypingTimeoutRef.current);
      }
      if (typingStopTimeoutRef.current) {
        clearTimeout(typingStopTimeoutRef.current);
      }
    };
  }, [socket, conversationId]);

  useEffect(() => {
    const scrollToBottom = () => {
      endRef.current?.scrollIntoView({ behavior: "auto", block: "end" });
    };
    scrollToBottom();
    const timer = setTimeout(scrollToBottom, 120);
    return () => clearTimeout(timer);
  }, [messages, conversationId]);

  useEffect(() => {
    if (!socket) return;
    const handler = (payload: { message?: string }) => {
      toastError({
        message: payload?.message || t("sendFailedFallback"),
      });
    };
    socket.on("message:error", handler);
    return () => {
      socket.off("message:error", handler);
    };
  }, [socket, t]);

  const handleInputChange = (value: string) => {
    setInput(value);

    if (!socket || !socket.connected) return;

    socket.emit("typing", { conversationId, isTyping: true });
    if (typingStopTimeoutRef.current) {
      clearTimeout(typingStopTimeoutRef.current);
    }
    typingStopTimeoutRef.current = setTimeout(() => {
      socket.emit("typing", { conversationId, isTyping: false });
    }, 1500);
  };

  const activeSlug = conversation?.slug ?? conversationSlug;
  const sendTarget = conversationId || targetIdOrSlug;

  const sendMessageViaRest = (
    text: string,
    attachment?: MessageAttachmentType,
  ) => {
    if (!sendTarget) return;
    restSend.mutate(
      {
        conversationId: sendTarget,
        slug: activeSlug,
        message: text,
        attachment,
      },
      {
        onError: (error) => {
          toastError({
            message: error.message || t("sendFailedFallback"),
          });
        },
      },
    );
  };

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed || !sendTarget) return;

    if (socket && socket.connected) {
      socket.timeout(5000).emit(
        "message:send",
        { conversationId: sendTarget, message: trimmed },
        (
          err: Error | null,
          ack?: { success?: boolean; message?: DirectMessageType },
        ) => {
          if (err || !ack?.success) {
            sendMessageViaRest(trimmed);
            return;
          }
          if (ack.message) {
            appendMessageToConversationCaches(queryClient, ack.message, [
              sendTarget,
              activeSlug,
            ]);
          }
        },
      );
      socket.emit("typing", { conversationId: sendTarget, isTyping: false });
    } else {
      sendMessageViaRest(trimmed);
    }

    if (typingStopTimeoutRef.current) {
      clearTimeout(typingStopTimeoutRef.current);
    }
    setInput("");
    setEmojiOpen(false);
  };

  const sendAttachmentMessage = (attachment: MessageAttachmentType) => {
    if (!sendTarget) return;
    if (socket && socket.connected) {
      socket.timeout(5000).emit(
        "message:send",
        {
          conversationId: sendTarget,
          message: "",
          attachment,
        },
        (
          err: Error | null,
          ack?: { success?: boolean; message?: DirectMessageType },
        ) => {
          if (err || !ack?.success) {
            sendMessageViaRest("", attachment);
            return;
          }
          if (ack.message) {
            appendMessageToConversationCaches(queryClient, ack.message, [
              sendTarget,
              activeSlug,
            ]);
          }
        },
      );
    } else {
      sendMessageViaRest("", attachment);
    }
  };

  const handleFileSelect = (file: File | undefined) => {
    if (!file || !sendTarget) return;

    if (file.size > MAX_FILE_SIZE) {
      toastError({
        message: t("fileTooLarge"),
      });
      return;
    }

    setUploading(true);
    uploadFile.mutate(
      { conversationId: sendTarget, file },
      {
        onSuccess: (attachment) => {
          sendAttachmentMessage(attachment);
        },
        onError: (error) => {
          toastError({
            message: error.message || t("uploadFailed"),
          });
        },
        onSettled: () => setUploading(false),
      },
    );
  };

  const handleDeleteMessage = (messageId: number) => {
    if (!sendTarget) return;
    if (socket && socket.connected) {
      socket.timeout(5000).emit(
        "message:delete",
        { conversationId: sendTarget, messageId },
        (err: Error | null, ack?: { success?: boolean }) => {
          if (err || !ack?.success) {
            restDelete.mutate({
              conversationId: sendTarget,
              slug: activeSlug,
              messageId,
            });
            return;
          }
          removeMessageFromConversationCaches(
            queryClient,
            sendTarget,
            messageId,
            [activeSlug],
          );
        },
      );
    } else {
      restDelete.mutate({
        conversationId: sendTarget,
        slug: activeSlug,
        messageId,
      });
    }
  };

  const pathname = usePathname();
  const basePath = pathname.startsWith("/client/conversations")
    ? "/client/conversations"
    : pathname.startsWith("/freelancer/conversations")
      ? "/freelancer/conversations"
      : "/conversations";

  const displayName =
    otherUser?.profile?.displayName ??
    tCommon("userFallback", { id: otherUser?.id ?? "" });
  const avatarUrl = otherUser?.profile?.avatarUrl ?? undefined;

  if (!isPermissionLoading && !canViewConversation) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-[#ffffff] p-6 text-center font-sans text-[#686c72] dark:bg-[#090a0c] dark:text-[#9a9fa5]">
        <p className="text-sm font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
          {t("noPermissionTitle")}
        </p>
        <p className="mt-1 text-xs">
          {t("noPermissionViewConversation")}
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-[#ffffff] font-sans dark:bg-[#090a0c]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#090a0c]/12 bg-[#f4f5f7] px-4 py-3 dark:border-white/10 dark:bg-[#121416] sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href={basePath}
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-none border border-[#090a0c]/15 bg-[#ffffff] text-[#686c72] hover:border-[#0069d3] hover:text-[#090a0c] dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#9a9fa5] dark:hover:text-[#f0f2f5] md:hidden"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <Avatar className="size-10 shrink-0 rounded-none border border-[#090a0c]/12 dark:border-white/10">
            <AvatarImage src={avatarUrl} alt={displayName} />
            <AvatarFallback className="rounded-none bg-[#0069d3]/10 font-mono text-xs font-bold text-[#0069d3] dark:bg-[#388efa]/15 dark:text-[#388efa]">
              {displayName.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <h3 className="truncate font-sans text-sm font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
              {displayName}
            </h3>
          </div>
        </div>
      </div>

      {/* Messages Stream */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-6">
        {!isPermissionLoading && !canViewMessages ? (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center text-[#686c72] dark:text-[#9a9fa5]">
            <p className="text-sm font-medium">
              {t("noPermissionViewMessages")}
            </p>
          </div>
        ) : isLoading || isPermissionLoading ? (
          <ChatMessagesSkeleton />
        ) : !messages || messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="mb-3 flex size-12 items-center justify-center rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] dark:border-white/10 dark:bg-[#121416]">
              <Avatar className="size-10 rounded-none">
                <AvatarImage src={avatarUrl} alt={displayName} />
                <AvatarFallback className="rounded-none bg-transparent font-mono text-xs font-bold text-[#090a0c] dark:text-[#f0f2f5]">
                  {displayName.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
            </div>
            <p className="font-sans text-sm font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
              {t("sayHello", { name: displayName })}
            </p>
            <p className="mt-0.5 max-w-xs text-xs text-[#686c72] dark:text-[#9a9fa5]">
              {t("historyStart")}
            </p>
          </div>
        ) : (
          messages.map((message) => {
            const isMine = message.senderId === currentUserId;
            const hasFile = Boolean(message.fileUrl);

            return (
              <div
                key={message.id}
                className={`group flex items-end gap-2 ${
                  isMine ? "justify-end" : "justify-start"
                }`}
              >
                {!isMine && (
                  <Avatar className="mb-1 size-7 shrink-0 rounded-none border border-[#090a0c]/12 dark:border-white/10">
                    <AvatarImage src={avatarUrl} alt={displayName} />
                    <AvatarFallback className="rounded-none bg-[#f4f5f7] font-mono text-[10px] font-bold text-[#090a0c] dark:bg-[#121416] dark:text-[#f0f2f5]">
                      {displayName.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                )}

                <div
                  className={`flex max-w-[82%] flex-col sm:max-w-[70%] ${
                    isMine ? "items-end" : "items-start"
                  }`}
                >
                  {hasFile ? (
                    <div
                      className={`overflow-hidden rounded-none border p-2.5 transition-colors ${
                        isMine
                          ? "border-[#0069d3] bg-[#0069d3] text-white dark:border-[#388efa] dark:bg-[#388efa] dark:text-[#090a0c]"
                          : "border-[#090a0c]/12 bg-[#f4f5f7] text-[#090a0c] dark:border-white/10 dark:bg-[#121416] dark:text-[#f0f2f5]"
                      }`}
                    >
                      {isImageType(message.fileType) ? (
                        <a
                          href={message.fileUrl ?? "#"}
                          target="_blank"
                          rel="noreferrer"
                          className="block overflow-hidden rounded-none"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={message.fileUrl ?? ""}
                            alt={message.fileName ?? tCommon("attachment")}
                            className="max-h-72 w-full object-cover transition-transform hover:scale-105"
                          />
                        </a>
                      ) : (
                        <a
                          href={message.fileUrl ?? "#"}
                          target="_blank"
                          rel="noreferrer"
                          className={`flex items-center gap-3 rounded-none p-2 transition-colors ${
                            isMine
                              ? "bg-black/15 text-white hover:bg-black/25 dark:text-[#090a0c]"
                              : "bg-[#ffffff] text-[#090a0c] hover:bg-[#e9ebee] dark:bg-[#1a1d21] dark:text-[#f0f2f5]"
                          }`}
                        >
                          <span
                            className={`flex size-9 shrink-0 items-center justify-center rounded-none ${
                              isMine ? "bg-black/20" : "border border-[#090a0c]/12 bg-[#f4f5f7] dark:border-white/10 dark:bg-[#121416]"
                            }`}
                          >
                            <FileText className="size-4" />
                          </span>
                          <span className="min-w-0 pr-2">
                            <span className="block max-w-[180px] truncate text-xs font-semibold">
                              {message.fileName ?? tCommon("attachment")}
                            </span>
                            <span className="block font-mono text-[10px] opacity-75">
                              {formatFileSize(message.fileSize)}
                            </span>
                          </span>
                          <Download className="size-4 shrink-0 opacity-80" />
                        </a>
                      )}
                      {message.message ? (
                        <p className="mt-2 px-1 text-xs leading-relaxed whitespace-pre-wrap">
                          {message.message}
                        </p>
                      ) : null}
                    </div>
                  ) : isEmojiOnly(message.message) ? (
                    <span className="py-1 text-4xl leading-none select-none">
                      {message.message.trim()}
                    </span>
                  ) : (
                    <div
                      className={`rounded-none border px-4 py-2.5 font-sans text-xs leading-relaxed transition-colors sm:text-sm ${
                        isMine
                          ? "border-[#0069d3] bg-[#0069d3] text-white dark:border-[#388efa] dark:bg-[#388efa] dark:text-[#090a0c]"
                          : "border-[#090a0c]/12 bg-[#f4f5f7] text-[#090a0c] dark:border-white/10 dark:bg-[#121416] dark:text-[#f0f2f5]"
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{message.message}</p>
                    </div>
                  )}

                  {/* Message timestamp & status footer */}
                  <div
                    className={`mt-1 flex items-center gap-1.5 px-1 font-mono text-[10px] tabular-nums text-[#686c72] dark:text-[#9a9fa5] ${
                      isMine ? "flex-row-reverse" : ""
                    }`}
                  >
                    <span>{formatMessageTime(message.createdAt)}</span>
                    {isMine && (
                      <span className="inline-flex items-center gap-0.5">
                        {message.isRead ? (
                          <CheckCheck className="size-3 text-[#0069d3] dark:text-[#388efa]" />
                        ) : (
                          <Check className="size-3 opacity-60" />
                        )}
                      </span>
                    )}
                    {isMine && canDeleteMessage && (
                      <button
                        type="button"
                        onClick={() => handleDeleteMessage(message.id)}
                        aria-label={t("deleteMessage")}
                        className="ml-1 cursor-pointer text-[#686c72] opacity-0 transition-opacity group-hover:opacity-100 hover:text-destructive dark:text-[#9a9fa5]"
                        title={t("deleteMessage")}
                      >
                        <Trash2 className="size-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {/* Typing indicator */}
      {otherTyping && (
        <div className="flex items-center gap-2 px-4 py-1 sm:px-6">
          <div className="flex items-center gap-1.5 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] px-3 py-1 font-mono text-[11px] text-[#686c72] dark:border-white/10 dark:bg-[#121416] dark:text-[#9a9fa5]">
            {t.rich("typing", {
              name: displayName,
              strong: (chunks) => (
                <span className="font-semibold text-[#090a0c] dark:text-[#f0f2f5]">{chunks}</span>
              ),
            })}
            <span className="ml-1 flex items-center gap-0.5">
              <span className="size-1 animate-bounce bg-[#0069d3] dark:bg-[#388efa]" />
              <span className="size-1 animate-bounce bg-[#0069d3] [animation-delay:0.2s] dark:bg-[#388efa]" />
              <span className="size-1 animate-bounce bg-[#0069d3] [animation-delay:0.4s] dark:bg-[#388efa]" />
            </span>
          </div>
        </div>
      )}

      {/* Sharp Editorial Input Bar */}
      <div className="border-t border-[#090a0c]/12 bg-[#ffffff] p-3 dark:border-white/10 dark:bg-[#090a0c] sm:p-4">
        {!isPermissionLoading && !canSendMessage ? (
          <div className="flex items-center justify-center rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-3 text-xs text-[#686c72] dark:border-white/10 dark:bg-[#121416] dark:text-[#9a9fa5]">
            {t("noPermissionSendMessage")}
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2 rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] px-3 py-1.5 transition-colors focus-within:border-[#0069d3] dark:border-white/12 dark:bg-[#121416] dark:focus-within:border-[#388efa]"
          >
            {/* File upload button */}
            {canUploadFile && (
              <>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-none text-[#686c72] transition-colors outline-none hover:bg-[#090a0c]/5 hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:bg-white/10 dark:hover:text-[#f0f2f5]"
                  title={t("attachFile")}
                >
                  {uploading ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Paperclip className="size-4" />
                  )}
                  <span className="sr-only">{t("attachFile")}</span>
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  accept=".jpg,.jpeg,.png,.gif,.webp,.bmp,.ico,.tiff,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.md,.csv,.js,.json,.xml,.zip,.gz,.7z,.rar,.tar"
                  onChange={(e) => {
                    handleFileSelect(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </>
            )}

            {/* Emoji Picker */}
            <EmojiPicker
              open={emojiOpen}
              onOpenChange={setEmojiOpen}
              onSelect={(emoji) => setInput((val) => val + emoji)}
            />

            {/* Text Input */}
            <input
              type="text"
              placeholder={t("typeMessage")}
              value={input}
              onChange={(e) => handleInputChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              className="flex-1 border-0 bg-transparent px-2 py-1 font-sans text-xs text-[#090a0c] placeholder:text-[#686c72] outline-none dark:text-[#f0f2f5] dark:placeholder:text-[#9a9fa5] sm:text-sm"
            />

            {/* Send button */}
            <button
              type="submit"
              disabled={!input.trim()}
              className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-none border border-[#090a0c] bg-[#090a0c] text-[#fafafa] transition-colors outline-none hover:border-[#0069d3] hover:bg-[#0069d3] disabled:opacity-30 dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
              title={t("sendMessage")}
            >
              <Send className="size-3.5" />
              <span className="sr-only">{t("send")}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
