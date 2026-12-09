import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { AdminProfileView } from "./components/admin-profile-view";
import { ProfileOverviewCardSkeleton } from "@/components/profile/profile-skeletons";

export async function generateMetadata() {
  const t = await getTranslations("adminProfile");
  return {
    title: t("title"),
    description: t("subtitle"),
  };
}

export default function AdminProfilePage() {
  return (
    <Suspense fallback={<ProfileOverviewCardSkeleton />}>
      <AdminProfileView />
    </Suspense>
  );
}

