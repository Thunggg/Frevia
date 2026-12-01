import { getTranslations } from "next-intl/server";
import { AuthPageIntro } from "../components/auth-shell";
import { LoginForm } from "./login-form";

type LoginPageProps = {
  searchParams: Promise<{ error?: string; redirect?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { error, redirect } = await searchParams;
  const t = await getTranslations("auth.login");

  return (
    <AuthPageIntro title={t("title")} description={t("description")}>
      <LoginForm oauthError={error} redirectTo={redirect} />
    </AuthPageIntro>
  );
}
