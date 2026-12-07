"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useActionPermission } from "@/hooks/use-action-permission";
import {
  useConversations,
  useHideConversation,
  useMarkConversationRead,
  usePinConversation,
} from "@/hooks/use-conversation";
import {
  Avatar,
  AvatarImage,
  AvatarFallback,
} from "@repo/ui/components/shadcn/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@repo/ui/components/shadcn/dropdown-menu";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@repo/ui/components/shadcn/alert-dialog";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import {
  CheckCheck,
  ChevronRight,
  Ellipsis,
  Loader2,
  MessageSquare,
  Paperclip,
  Pin,
  PinOff,
  Search,
  Trash2,
  X,
} from "@/components/icons";
import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

type ConversationListProps = {
  currentUserId: number | null;
};

export function ConversationList({ currentUserId }: ConversationListProps) {
  const t = useTranslations("chat");
  const tCommon = useTranslations("common");
  const format = useFormatter();
  const { can, isLoading: isPermissionLoading } = useActionPermission();

  const canViewConversations = can("GET", "/api/conversations");
  const canPinConversation = can("PATCH", "/api/conversations/:id/pin");
  const canMarkRead = can("PATCH", "/api/conversations/:id/read");
  const canHideConversation = can("PATCH", "/api/conversations/:id/hide");

  const { data: conversations, isLoading } = useConversations(canViewConversations);
  const pathname = usePathname();
  const router = useRouter();
  const hideConversation = useHideConversation();
  const markRead = useMarkConversationRead();
  const pinConversation = usePinConversation();
  const [searchQuery, setSearchQuery] = useState("");
  const [conversationToDelete, setConversationToDelete] = useState<{
    id: number;
    slug: string;
  } | null>(null);
  const basePath = pathname.startsWith("/client/conversations")
    ? "/client/conversations"
    : pathname.startsWith("/freelancer/conversations")
      ? "/freelancer/conversations"
      : "/conversations";

  const deleting = hideConversation.isPending;

  const formatTime = (createdAt?: string | Date | null): string => {
    if (!createdAt) return "";
    const date = new Date(createdAt);
    const now = new Date();

    if (date.toDateString() === now.toDateString()) {
      return format.dateTime(date, { hour: "numeric", minute: "2-digit" });
    }

    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (date.toDateString() === yesterday.toDateString()) {
      return tCommon("yesterday");
    }

    return format.dateTime(date, { month: "short", day: "numeric" });
  };

  const handleDelete = () => {
    if (conversationToDelete == null) return;

    hideConversation.mutate(conversationToDelete.id, {
      onSuccess: () => {
        toastSuccess({ message: t("deleted") });
        if (
          pathname === `${basePath}/${conversationToDelete.slug}` ||
          pathname === `${basePath}/${conversationToDelete.id}`
        ) {
          router.push(basePath);
        }
      },
      onError: (error) => {
        toastError({ message: error.message || t("deleteFailed") });
      },
      onSettled: () => setConversationToDelete(null),
    });
  };

  const handleMarkAsRead = (conversationId: number) => {
    if (markRead.isPending) return;
    markRead.mutate(conversationId, {
      onError: (error) => {
        toastError({ message: error.message || t("markReadFailed") });
      },
    });
  };

  const handleTogglePin = (conversationId: number, pinned: boolean) => {
    if (pinConversation.isPending) return;
    pinConversation.mutate(
      { conversationId, pinned: !pinned },
      {
        onError: (error) => {
          toastError({ message: error.message || t("pinFailed") });
        },
      },
    );
  };

  const filteredConversations = useMemo(() => {
    if (!conversations) return [];
    if (!searchQuery.trim()) return conversations;
    const query = searchQuery.toLowerCase();
    return conversations.filter((c) => {
      const name =
        c.otherUser.profile?.displayName ??
        tCommon("userFallback", { id: c.otherUser.id });
      const msg = c.lastMessage?.message ?? "";
      return name.toLowerCase().includes(query) || msg.toLowerCase().includes(query);
    });
  }, [conversations, searchQuery, tCommon]);

  return (
    <aside className="flex h-full w-full flex-col border-r border-[#090a0c]/12 bg-[#ffffff] font-sans dark:border-white/10 dark:bg-[#090a0c]">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#090a0c]/12 bg-[#f4f5f7] p-4 dark:border-white/10 dark:bg-[#121416]">
        <div className="flex items-center justify-between">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
            {t("messages")}
          </h2>
        </div>

        {/* Search inside conversation list */}
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 size-3.5 text-[#686c72] dark:text-[#9a9fa5]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t("searchChats")}
            className="h-9 w-full rounded-none border border-[#090a0c]/15 bg-[#ffffff] pr-7 pl-8 text-xs font-normal text-[#090a0c] placeholder:text-[#686c72] outline-none transition-colors focus:border-[#0069d3] dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:placeholder:text-[#9a9fa5] dark:focus:border-[#388efa]"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 flex size-4 cursor-pointer items-center justify-center rounded-none text-[#686c72] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:text-[#f0f2f5]"
            >
              <X className="size-3" />
            </button>
          ) : null}
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto py-2">
        {!isPermissionLoading && !canViewConversations ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] text-[#686c72] dark:border-white/10 dark:bg-[#121416] dark:text-[#9a9fa5]">
              <MessageSquare className="size-5" />
            </div>
            <p className="text-sm font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
              {t("noPermissionTitle")}
            </p>
            <p className="mx-auto mt-1 max-w-xs text-xs text-[#686c72] dark:text-[#9a9fa5]">
              {t("noPermissionViewConversations")}
            </p>
          </div>
        ) : isPermissionLoading || isLoading ? (
          <div className="space-y-1" role="status" aria-busy="true">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="px-2">
                <div className="flex items-center gap-3 rounded-none px-3 py-2.5">
                  <Skeleton className="size-10 shrink-0 rounded-none" />
                  <div className="min-w-0 flex-1 space-y-1.5 pr-6">
                    <div className="flex items-center justify-between gap-2">
                      <Skeleton className="h-3.5 w-24 rounded-none" />
                      <Skeleton className="h-2.5 w-10 rounded-none" />
                    </div>
                    <Skeleton className="h-3 w-40 max-w-full rounded-none" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : !conversations || conversations.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] text-[#686c72] dark:border-white/10 dark:bg-[#121416] dark:text-[#9a9fa5]">
              <MessageSquare className="size-5" />
            </div>
            <p className="text-sm font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
              {t("noConversations")}
            </p>
            <p className="mx-auto mt-1 max-w-xs text-xs text-[#686c72] dark:text-[#9a9fa5]">
              {t("noConversationsHint")}
            </p>
          </div>
        ) : filteredConversations.length === 0 ? (
          <div className="px-4 py-10 text-center text-xs text-[#686c72] dark:text-[#9a9fa5]">
            {t("noChatsMatch", { query: searchQuery })}
          </div>
        ) : (
          <ul className="divide-y divide-[#090a0c]/8 dark:divide-white/8">
            {filteredConversations.map((conversation) => {
              const displayName =
                conversation.otherUser.profile?.displayName ??
                tCommon("userFallback", { id: conversation.otherUser.id });
              const avatarUrl =
                conversation.otherUser.profile?.avatarUrl ?? undefined;
              const isActive =
                pathname === `${basePath}/${conversation.slug}` ||
                pathname === `${basePath}/${conversation.id}`;

              return (
                <li
                  key={conversation.id}
                  className="group relative"
                >
                  <Link
                    href={`${basePath}/${conversation.slug}`}
                    className={`flex items-center gap-3 border-l-2 px-4 py-3 transition-colors ${
                      isActive
                        ? "border-l-[#0069d3] bg-[#0069d3]/8 font-medium text-[#090a0c] dark:border-l-[#388efa] dark:bg-[#388efa]/12 dark:text-[#f0f2f5]"
                        : "border-l-transparent text-[#686c72] hover:bg-[#f4f5f7] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:bg-[#121416] dark:hover:text-[#f0f2f5]"
                    }`}
                  >
                    <div className="relative shrink-0">
                      <Avatar className="size-10 rounded-none border border-[#090a0c]/12 dark:border-white/10">
                        <AvatarImage src={avatarUrl} alt={displayName} />
                        <AvatarFallback className="rounded-none bg-[#0069d3]/10 font-mono text-xs font-bold text-[#0069d3] dark:bg-[#388efa]/15 dark:text-[#388efa]">
                          {displayName.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      {conversation.unreadCount > 0 && (
                        <span className="absolute -top-0.5 -right-0.5 flex size-2.5 rounded-none bg-[#0069d3] ring-2 ring-[#ffffff] dark:bg-[#388efa] dark:ring-[#090a0c]" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 pr-6">
                      <div className="flex items-baseline justify-between gap-1.5">
                        <p className="flex items-center gap-1 truncate font-sans text-xs font-semibold text-[#090a0c] dark:text-[#f0f2f5] sm:text-sm">
                          {conversation.pinnedAt ? (
                            <Pin className="size-3 shrink-0 text-[#0069d3] dark:text-[#388efa]" />
                          ) : null}
                          <span className="truncate">{displayName}</span>
                        </p>
                        {conversation.lastMessage ? (
                          <span className="shrink-0 font-mono text-[10px] font-normal tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
                            {formatTime(conversation.lastMessage.createdAt)}
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p className="min-w-0 flex-1 truncate text-xs font-normal text-[#686c72] dark:text-[#9a9fa5]">
                          {conversation.lastMessage ? (
                            <>
                              {conversation.lastMessage.senderId ===
                                currentUserId && (
                                <span className="font-semibold text-[#090a0c]/80 dark:text-[#f0f2f5]/80">
                                  {t("youPrefix")}{" "}
                                </span>
                              )}
                              {conversation.lastMessage.fileUrl ? (
                                <span className="inline-flex items-center gap-1">
                                  <Paperclip className="size-3 shrink-0" />
                                  {conversation.lastMessage.fileName ??
                                    tCommon("attachment")}
                                </span>
                              ) : (
                                conversation.lastMessage.message
                              )}
                            </>
                          ) : (
                            t("noMessagesYet")
                          )}
                        </p>
                        {conversation.unreadCount > 0 && (
                          <span className="rounded-none bg-[#0069d3] px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-white dark:bg-[#388efa] dark:text-[#090a0c]">
                            {conversation.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>

                  {/* Menu "..." actions */}
                  {(canPinConversation || canMarkRead || canHideConversation) && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          className="absolute top-1/2 right-3.5 flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-none border border-[#090a0c]/12 bg-[#ffffff] text-[#686c72] opacity-0 transition-opacity group-hover:opacity-100 hover:border-[#0069d3] hover:text-[#090a0c] focus:opacity-100 dark:border-white/10 dark:bg-[#121416] dark:text-[#9a9fa5] dark:hover:text-[#f0f2f5]"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                          }}
                        >
                          <Ellipsis className="size-3.5" />
                          <span className="sr-only">{t("moreActions")}</span>
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="end"
                        sideOffset={4}
                        className="flex w-44 flex-col gap-1 rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-1 font-sans shadow-lg dark:border-white/12 dark:bg-[#121416]"
                      >
                        {canPinConversation && (
                          <DropdownMenuItem
                            disabled={pinConversation.isPending}
                            className="cursor-pointer rounded-none px-3 py-1.5 text-xs font-medium"
                            onSelect={() =>
                              handleTogglePin(
                                conversation.id,
                                Boolean(conversation.pinnedAt),
                              )
                            }
                          >
                            {conversation.pinnedAt ? (
                              <PinOff className="mr-2 size-3.5" />
                            ) : (
                              <Pin className="mr-2 size-3.5" />
                            )}
                            {conversation.pinnedAt ? t("unpinChat") : t("pinChat")}
                          </DropdownMenuItem>
                        )}
                        {canMarkRead && (
                          <DropdownMenuItem
                            disabled={
                              conversation.unreadCount === 0 || markRead.isPending
                            }
                            className="cursor-pointer rounded-none px-3 py-1.5 text-xs font-medium"
                            onSelect={() => handleMarkAsRead(conversation.id)}
                          >
                            <CheckCheck className="mr-2 size-3.5" />
                            {t("markAsRead")}
                          </DropdownMenuItem>
                        )}
                        {canHideConversation && (
                          <DropdownMenuItem
                            disabled={deleting}
                            className="cursor-pointer rounded-none px-3 py-1.5 text-xs font-medium text-destructive focus:bg-destructive/10 focus:text-destructive"
                            onSelect={() =>
                              setConversationToDelete({
                                id: conversation.id,
                                slug: conversation.slug,
                              })
                            }
                          >
                            <Trash2 className="mr-2 size-3.5" />
                            {t("deleteChat")}
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Sharp Editorial Delete Dialog */}
      <AlertDialog
        open={conversationToDelete != null}
        onOpenChange={(open) => {
          if (!open) setConversationToDelete(null);
        }}
      >
        <AlertDialogContent className="max-w-sm rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-5 font-sans shadow-2xl dark:border-white/12 dark:bg-[#121416]">
          <div className="flex flex-col gap-3">
            <div className="px-1">
              <AlertDialogTitle className="font-sans text-base font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                {t("deleteConversation")}
              </AlertDialogTitle>
              <AlertDialogDescription className="mt-1 font-sans text-xs leading-normal text-[#686c72] dark:text-[#9a9fa5]">
                {t("deleteConversationHint")}
              </AlertDialogDescription>
            </div>

            <div className="mt-1 flex flex-col gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="group flex w-full cursor-pointer items-center justify-between rounded-none border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-destructive transition-colors outline-none hover:bg-destructive/15 disabled:opacity-50"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex size-7 shrink-0 items-center justify-center rounded-none bg-destructive/15 text-destructive">
                    {deleting ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="size-3.5" />
                    )}
                  </div>
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em]">
                    {t("deleteChat")}
                  </span>
                </div>
                <ChevronRight className="size-3.5 text-destructive transition-transform group-hover:translate-x-0.5" />
              </button>

              <AlertDialogCancel disabled={deleting} className="group m-0 flex h-auto w-full cursor-pointer items-center justify-between rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] px-3.5 py-2.5 text-[#090a0c] transition-colors outline-none hover:bg-[#e9ebee] disabled:opacity-50 dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:hover:bg-[#23272c]"><div className="flex items-center gap-2.5">
                    <div className="flex size-7 shrink-0 items-center justify-center rounded-none border border-[#090a0c]/12 bg-[#ffffff] text-[#686c72] dark:border-white/10 dark:bg-[#121416] dark:text-[#9a9fa5]">
                      <X className="size-3.5" />
                    </div>
                    <span className="font-mono text-[11px] font-medium uppercase tracking-[0.06em]">
                      {tCommon("cancel")}
                    </span>
                  </div>
                  <ChevronRight className="size-3.5 text-[#686c72] transition-transform group-hover:translate-x-0.5 dark:text-[#9a9fa5]" /></AlertDialogCancel>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </aside>
  );
}
