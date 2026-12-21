import { getTranslations } from "next-intl/server";
import { MessageSquare } from "@/components/icons";
import { UserIdAutoRedirect } from "./user-id-auto-redirect";

type ConversationsEmptyViewProps = {
  userId?: string;
};

export const ConversationsEmptyView = async ({
  userId,
}: ConversationsEmptyViewProps) => {
  const t = await getTranslations("chat");
  const targetUserId = userId ? Number(userId) : null;

  return (
    <div className="relative flex h-full flex-col items-center justify-center gap-4 bg-[#ffffff] px-6 text-center font-sans dark:bg-[#090a0c]">
      {targetUserId && targetUserId > 0 ? (
        <UserIdAutoRedirect targetUserId={targetUserId} />
      ) : null}

      <div className="flex size-14 items-center justify-center rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] text-[#686c72] dark:border-white/10 dark:bg-[#121416] dark:text-[#9a9fa5]">
        <MessageSquare className="size-6" />
      </div>
      <div>
        <h1 className="font-sans text-xl font-semibold tracking-tight text-[#090a0c] dark:text-[#f0f2f5]">
          {t("yourMessages")}
        </h1>
        <p className="mt-1.5 max-w-sm text-xs leading-relaxed font-normal text-[#686c72] dark:text-[#9a9fa5]">
          {t("selectConversation")}
        </p>
      </div>
    </div>
  );
};
