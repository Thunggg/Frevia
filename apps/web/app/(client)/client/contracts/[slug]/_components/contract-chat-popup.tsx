"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { useConversations } from "@/hooks/use-conversation";
import { useNotificationContext } from "@/providers/notification-provider";
import { ConversationSocketContext } from "@/app/conversations/components/conversation-socket-context";
import { ChatView } from "@/app/conversations/components/chat-view";
import { Avatar, AvatarFallback, AvatarImage } from "@repo/ui/components/shadcn/avatar";
import { Loader2, X } from "lucide-react";

export interface ContractChatPopupProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conversationId: number | null;
  counterpartyId: number;
  counterpartyName: string;
  counterpartyAvatarUrl?: string | null;
  currentUserId?: number | null;
  accessToken?: string | null;
  socketUrl?: string;
  isStartingChat?: boolean;
  onOpenChat: (counterpartyId: number) => Promise<void> | void;
}

export function ContractChatPopup({
  open,
  onOpenChange,
  conversationId,
  counterpartyId,
  counterpartyName,
  counterpartyAvatarUrl,
  currentUserId,
  isStartingChat = false,
  onOpenChat,
}: ContractChatPopupProps) {
  const t = useTranslations("contractWorkspace");
  const { conversationSocket, connected } = useNotificationContext();
  const socketValue = useMemo(
    () => ({ socket: conversationSocket, connected }),
    [conversationSocket, connected],
  );
  const { data: conversations = [] } = useConversations();

  const unreadMessages = (conversations ?? []).reduce(
    (sum, c) => sum + (c.unreadCount || 0),
    0,
  );

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
      {open && conversationId ? (
        <div className="relative h-[520px] w-[360px] max-w-[calc(100vw-3rem)] overflow-hidden rounded-none border border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="absolute top-2 right-2 z-10 flex size-7 cursor-pointer items-center justify-center rounded-none border border-[#090a0c]/15 bg-[#ffffff]/90 text-[#686c72] hover:text-[#090a0c] dark:border-white/12 dark:bg-[#121416]/90 dark:text-[#9a9fa5] dark:hover:text-[#f0f2f5]"
            aria-label={t("closeChatAria")}
          >
            <X className="size-4" />
          </button>
          <ConversationSocketContext.Provider value={socketValue}>
            <ChatView
              conversationId={conversationId}
              currentUserId={currentUserId ?? null}
            />
          </ConversationSocketContext.Provider>
        </div>
      ) : null}

      <div className="relative overflow-visible">
        {unreadMessages > 0 ? (
          <span className="pointer-events-none absolute -top-2 -right-2 z-40 flex h-[18px] min-w-[18px] items-center justify-center rounded-none bg-red-600 px-1 font-mono text-[10px] font-bold leading-none text-white ring-2 ring-[#ffffff] dark:ring-[#090a0c]">
            {unreadMessages > 99 ? "99+" : unreadMessages}
          </span>
        ) : null}
        <button
          type="button"
          onClick={() =>
            open ? onOpenChange(false) : void onOpenChat(counterpartyId)
          }
          disabled={isStartingChat}
          className="flex size-14 cursor-pointer items-center justify-center overflow-hidden rounded-none border border-[#090a0c]/20 bg-[#ffffff] transition-colors hover:border-[#0069d3] dark:border-white/20 dark:bg-[#121416] dark:hover:border-[#388efa]"
          aria-label={t("toggleChatAria")}
        >
          {isStartingChat ? (
            <Loader2 className="size-5 animate-spin text-[#0069D3] dark:text-[#388efa]" />
          ) : (
            <Avatar className="size-12 rounded-none">
              <AvatarImage
                src={counterpartyAvatarUrl || undefined}
                className="object-cover"
              />
              <AvatarFallback className="rounded-none font-mono text-xs font-bold">
                {counterpartyName.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
          )}
        </button>
      </div>
    </div>
  );
}
