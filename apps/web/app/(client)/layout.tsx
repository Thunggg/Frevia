import authServerRequest from "@/apiRequests/auth.server";
import { RoleName } from "@shared/types";
import { redirect } from "next/navigation";
import { ClientSidebar } from "./_components/client-sidebar";

export default async function ClientDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await authServerRequest.getMe();

  if (!user || user.isBanned) {
    redirect("/login?redirect=/client/jobs");
  }

  const primaryRole =
    user.roles.find((role) => role.isPrimary)?.name ?? user.roles[0]?.name;

  if (primaryRole !== RoleName.CLIENT) {
    redirect("/access-denied?requiredRole=client");
  }

  return (
    <>
      <style>{`html, body { overflow: hidden; }`}</style>
      <div className="flex h-dvh flex-col overflow-hidden bg-[#ffffff] font-sans text-[#090a0c] md:flex-row dark:bg-[#090a0c] dark:text-[#f0f2f5]">
        <ClientSidebar />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">{children}</main>
        </div>
      </div>
    </>
  );
}
