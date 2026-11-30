import { getTranslations } from "next-intl/server";
import { AuthPageIntro } from "../components/auth-shell";
import { RegisterForm } from "./register-form";

export default async function RegisterPage() {
  const t = await getTranslations("auth.register");

  return (
    <AuthPageIntro title={t("title")} description={t("description")}>
      <RegisterForm />
    </AuthPageIntro>
  );
}
