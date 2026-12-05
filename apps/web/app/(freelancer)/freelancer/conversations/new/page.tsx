import { getTranslations } from "next-intl/server";
import authServerRequest from "@/apiRequests/auth.server";
import { NewConversationView } from "@/app/conversations/components/new-conversation-view";

type FreelancerNewConversationPageProps = {
  searchParams: Promise<{ participantId?: string }>;
};

const FreelancerNewConversationPage = async ({
  searchParams,
}: FreelancerNewConversationPageProps) => {
  const { participantId } = await searchParams;
  const participantIdNum = Number(participantId);
  const t = await getTranslations("chat");

  if (!participantId || isNaN(participantIdNum) || participantIdNum <= 0) {
    return (
      <div className="flex h-full items-center justify-center bg-[#ffffff] font-sans dark:bg-[#090a0c]">
        <p className="border border-[#090a0c]/12 bg-[#f4f5f7] px-4 py-2.5 font-mono text-xs text-[#686c72] dark:border-white/10 dark:bg-[#121416] dark:text-[#9a9fa5]">
          {t("invalidParticipant")}
        </p>
      </div>
    );
  }

  const user = await authServerRequest.getMe();
  const currentUserId = user?.id ?? null;

  return (
    <NewConversationView
      participantId={participantIdNum}
      currentUserId={currentUserId}
      basePath="/freelancer"
    />
  );
};

export default FreelancerNewConversationPage;
