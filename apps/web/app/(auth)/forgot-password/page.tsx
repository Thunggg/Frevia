import { getTranslations } from "next-intl/server";
import { AuthPageIntro } from "../components/auth-shell";
import { ForgotPasswordForm } from "./forgot-password-form";

export default async function ForgotPasswordPage() {
  const t = await getTranslations("auth.forgotPassword");

  return (
    <AuthPageIntro title={t("title")} description={t("description")}>
      <ForgotPasswordForm />
    </AuthPageIntro>
  );
}
