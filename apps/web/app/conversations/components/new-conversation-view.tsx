"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Send } from "@/components/icons";
import Link from "next/link";
import { useActionPermission } from "@/hooks/use-action-permission";
import { useCreateConversation, useSendConversationMessage } from "@/hooks/use-conversation";
import { accountProfileApi } from "@/apiRequests/account-profile";
import {
  Avatar,
  AvatarImage,
  AvatarFallback,
} from "@repo/ui/components/shadcn/avatar";
import { toastError } from "@repo/ui/components/shadcn/toast";

type NewConversationViewProps = {
  participantId: number;
  currentUserId: number | null;
  /**
   * Tiền tố khu vực đang đứng ("/client" hoặc "/freelancer").
   *
   * Component này được dùng chung bởi 3 page (shared, client, freelancer). Nếu
   * luôn điều hướng về "/conversations/[id]" thì người dùng ở khu vực client/
   * freelancer sẽ bị đẩy ra khỏi dashboard shell (mất sidebar) sang shell công
   * khai. Mặc định rỗng để page shared giữ nguyên hành vi cũ.
   */
  basePath?: string;
  initialMessage?: string;
};

export function NewConversationView({
  participantId,
  basePath = "",
  initialMessage = "",
}: NewConversationViewProps) {
  const router = useRouter();
  const t = useTranslations("chat");
  const tCommon = useTranslations("common");
  const [input, setInput] = useState(initialMessage ?? "");
  const [participantName, setParticipantName] = useState<string | null>(null);
  const [participantAvatar, setParticipantAvatar] = useState<string | null>(null);
  const [loadingParticipant, setLoadingParticipant] = useState(true);
  const { can, isLoading: isPermissionLoading } = useActionPermission();
  const canStartConversation = can("POST", "/api/conversations");
  const createConversation = useCreateConversation();
  const sendConversationMessage = useSendConversationMessage();

  useEffect(() => {
    let active = true;

    void (async () => {
      setLoadingParticipant(true);
      try {
        const response = await accountProfileApi.getClientProfile(participantId);
        if (!active) return;
        setParticipantName(
          response.data.clientProfile.companyName ??
            response.data.displayName ??
            tCommon("userFallback", { id: participantId }),
        );
        setParticipantAvatar(response.data.avatarUrl ?? null);
      } catch {
        if (!active) return;
        setParticipantName(tCommon("userFallback", { id: participantId }));
      } finally {
        if (active) setLoadingParticipant(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [participantId, tCommon]);

  const displayName =
    participantName ?? tCommon("userFallback", { id: participantId });

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed) return;

    createConversation.mutate(participantId, {
      onSuccess: async (conversation) => {
        try {
          await sendConversationMessage.mutateAsync({
            conversationId: conversation.id,
            message: trimmed,
          });
          router.push(`${basePath}/conversations/${conversation.slug}`);
        } catch {
          router.push(`${basePath}/conversations/${conversation.slug}`);
        }
      },
      onError: (error) => {
        toastError({
          message: error.message || t("startChatFailed"),
        });
      },
    });
  };

  return (
    <div className="flex h-full flex-col bg-[#ffffff] font-sans dark:bg-[#090a0c]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#090a0c]/12 bg-[#f4f5f7] px-4 py-3 dark:border-white/10 dark:bg-[#121416] sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/conversations"
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-none border border-[#090a0c]/15 bg-[#ffffff] text-[#686c72] hover:border-[#0069d3] hover:text-[#090a0c] dark:border-white/12 dark:bg-[#1a1d21] dark:text-[#9a9fa5] dark:hover:text-[#f0f2f5] md:hidden"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <Avatar className="size-10 shrink-0 rounded-none border border-[#090a0c]/12 dark:border-white/10">
            <AvatarImage src={participantAvatar ?? undefined} alt={displayName} />
            <AvatarFallback className="rounded-none bg-[#0069d3]/10 font-mono text-xs font-bold text-[#0069d3] dark:bg-[#388efa]/15 dark:text-[#388efa]">
              {displayName.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <h3 className="truncate font-sans text-sm font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
              {loadingParticipant ? t("loading") : displayName}
            </h3>
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
              {t("newConversationLabel")}
            </p>
          </div>
        </div>
      </div>

      {/* Empty state */}
      <div className="flex flex-1 items-center justify-center px-4">
        <div className="text-center">
          <Avatar className="mx-auto size-16 rounded-none border border-[#090a0c]/12 dark:border-white/10">
            <AvatarImage src={participantAvatar ?? undefined} alt={displayName} />
            <AvatarFallback className="rounded-none bg-[#0069d3]/10 font-mono text-xl font-bold text-[#0069d3] dark:bg-[#388efa]/15 dark:text-[#388efa]">
              {displayName.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <p className="mt-3 font-sans text-base font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
            {loadingParticipant ? t("loading") : displayName}
          </p>
          <p className="mt-1 text-xs text-[#686c72] dark:text-[#9a9fa5]">
            {t("sendToStart")}
          </p>
        </div>
      </div>

      {/* Sharp Editorial Input */}
      <div className="border-t border-[#090a0c]/12 bg-[#ffffff] p-3 dark:border-white/10 dark:bg-[#090a0c] sm:p-4">
        {!isPermissionLoading && !canStartConversation ? (
          <div className="flex items-center justify-center rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-3 text-xs text-[#686c72] dark:border-white/10 dark:bg-[#121416] dark:text-[#9a9fa5]">
            {t("noPermissionStartConversation")}
          </div>
        ) : (
          <form
            className="flex items-center gap-2 rounded-none border border-[#090a0c]/15 bg-[#f4f5f7] px-3 py-1.5 transition-colors focus-within:border-[#0069d3] dark:border-white/12 dark:bg-[#121416] dark:focus-within:border-[#388efa]"
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
          >
            <input
              placeholder={t("typeFirstMessage")}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="flex-1 border-0 bg-transparent px-2 py-1 font-sans text-xs text-[#090a0c] placeholder:text-[#686c72] outline-none dark:text-[#f0f2f5] dark:placeholder:text-[#9a9fa5] sm:text-sm"
              autoFocus
            />
            <button
              type="submit"
              disabled={!input.trim() || createConversation.isPending}
              className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-none border border-[#090a0c] bg-[#090a0c] text-[#fafafa] transition-colors outline-none hover:border-[#0069d3] hover:bg-[#0069d3] disabled:opacity-30 dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
            >
              {createConversation.isPending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Send className="size-3.5" />
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
