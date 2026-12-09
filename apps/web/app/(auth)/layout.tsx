import type { ReactNode } from "react";

import { AuthStageShell } from "./components/auth-shell";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return <AuthStageShell>{children}</AuthStageShell>;
}
