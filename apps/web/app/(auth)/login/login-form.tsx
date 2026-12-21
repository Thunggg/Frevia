"use client";

import { useGoogleLink, useLogin } from "@/hooks/use-auth";
import { ApiFail } from "@/lib/http";
import { handleErrorApi } from "@/lib/utils";
import { authApiRequest } from "@/apiRequests/auth";
import { useTranslatedResolver } from "@/lib/form-resolver";
import { Button } from "@repo/ui/components/shadcn/button";
import { Checkbox } from "@repo/ui/components/shadcn/checkbox";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@repo/ui/components/shadcn/field";
import { Input } from "@repo/ui/components/shadcn/input";
import { Label } from "@repo/ui/components/shadcn/label";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import { canAccessAdminPortal } from "@/lib/admin-access";
import { LoginBodySchema, RoleName } from "@shared/types";
import { Eye, EyeOff, Loader2 } from "@/components/icons";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import type * as z from "zod";
import {
  EDITORIAL_CHECKBOX_CLASS,
  EDITORIAL_DIVIDER_TEXT_STYLE,
  EDITORIAL_FIELD_LABEL_CLASS,
  EDITORIAL_INPUT_CLASS,
  EDITORIAL_LINK_CLASS,
  EDITORIAL_OUTLINE_BUTTON_CLASS,
  EDITORIAL_PASSWORD_TOGGLE_CLASS,
  EDITORIAL_PRIMARY_BUTTON_CLASS,
  EditorialPrimaryArrow,
  GoogleBrandIcon,
} from "../components/auth-editorial";

export function LoginForm({
  oauthError,
  redirectTo,
}: {
  oauthError?: string;
  redirectTo?: string;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const t = useTranslations("auth.login");
  const tField = useTranslations("auth.fields");
  const tAction = useTranslations("auth.actions");
  const [showPassword, setShowPassword] = useState(false);

  const loginMutation = useLogin();
  const googleLinkMutation = useGoogleLink();

  const safeRedirect =
    redirectTo &&
    redirectTo.startsWith("/") &&
    !redirectTo.startsWith("//") &&
    !redirectTo.startsWith("/login") &&
    !redirectTo.startsWith("/register")
      ? redirectTo
      : null;

  useEffect(() => {
    if (!oauthError) return;
    if (oauthError === "google_cancelled") {
      toastError({ message: t("googleCancelled"), duration: 4000 });
    } else if (oauthError === "google_banned") {
      toastError({ message: t("googleBanned"), duration: 4000 });
    } else if (oauthError === "google_unavailable") {
      toastError({ message: t("googleUnavailable"), duration: 4000 });
    } else if (oauthError === "google") {
      toastError({ message: t("googleFailed"), duration: 4000 });
    }
  }, [oauthError, t]);

  const form = useForm<z.infer<typeof LoginBodySchema>>({
    resolver:
      useTranslatedResolver<z.infer<typeof LoginBodySchema>>(LoginBodySchema),
    defaultValues: {
      email: "",
      password: "",
      rememberMe: false,
    },
  });

  function onSubmit(payload: z.infer<typeof LoginBodySchema>) {
    loginMutation.mutate(payload, {
      onSuccess: async (response) => {
        if (response.success) {
          toastSuccess({ message: t("success") });
          queryClient.clear();
          try {
            const meRes = await authApiRequest.me();
            if (meRes.success) {
              queryClient.setQueryData(["me"], meRes.data);
            }
            const primaryRole = meRes.success
              ? meRes.data?.roles?.find((r) => r.isPrimary)?.name
              : null;

            if (safeRedirect) {
              router.push(safeRedirect);
            } else if (
              primaryRole === RoleName.ADMIN ||
              (primaryRole !== RoleName.CLIENT &&
                primaryRole !== RoleName.FREELANCER &&
                canAccessAdminPortal(meRes.data))
            ) {
              router.push("/admin");
            } else if (primaryRole === RoleName.CLIENT) {
              router.push("/client/jobs");
            } else if (primaryRole === RoleName.FREELANCER) {
              router.push("/freelancer");
            } else {
              router.push("/");
            }
            router.refresh();
          } catch {
            router.push("/dashboard");
            router.refresh();
          }
        }
      },
      onError: (error) => {
        if (error instanceof ApiFail) {
          handleErrorApi({
            error: error.response,
            setError: form.setError,
            duration: 3000,
          });
        } else {
          toastError({ message: t("failed"), duration: 3000 });
        }
      },
    });
  }

  function clickGoogleLogin() {
    googleLinkMutation.mutate(
      safeRedirect ? { redirect: safeRedirect } : undefined,
      {
        onSuccess: (response) => {
          if (response.success) {
            window.location.href = response.data.url;
          }
        },
        onError: () => {
          toastError({ message: t("googleLinkFailed"), duration: 3000 });
        },
      },
    );
  }

  return (
    <div>
      <form id="login-form" onSubmit={form.handleSubmit(onSubmit)}>
        <FieldGroup className="gap-4">
          <Controller
            name="email"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="email" className={EDITORIAL_FIELD_LABEL_CLASS}>
                  {tField("email")}
                </FieldLabel>
                <Input
                  {...field}
                  id="email"
                  type="email"
                  placeholder={tField("emailPlaceholder")}
                  autoComplete="email"
                  className={EDITORIAL_INPUT_CLASS}
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="password"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="password" className={EDITORIAL_FIELD_LABEL_CLASS}>
                  {tField("password")}
                </FieldLabel>
                <div className="relative">
                  <Input
                    {...field}
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder={t("passwordPlaceholder")}
                    autoComplete="current-password"
                    className={`${EDITORIAL_INPUT_CLASS} pr-10`}
                    aria-invalid={fieldState.invalid}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className={EDITORIAL_PASSWORD_TOGGLE_CLASS}
                    aria-label={
                      showPassword
                        ? tAction("hidePassword")
                        : tAction("showPassword")
                    }
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <div className="flex items-center justify-between gap-3 pt-0.5">
            <Controller
              name="rememberMe"
              control={form.control}
              render={({ field }) => (
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="remember"
                    checked={Boolean(field.value)}
                    onCheckedChange={(checked) =>
                      field.onChange(checked === true)
                    }
                    className={EDITORIAL_CHECKBOX_CLASS}
                  />
                  <Label
                    htmlFor="remember"
                    className="cursor-pointer text-[13px] font-normal text-[#686c72] dark:text-[#9a9fa5]"
                  >
                    {t("rememberMe")}
                  </Label>
                </div>
              )}
            />
            <Link
              href="/forgot-password"
              className={`text-[13px] ${EDITORIAL_LINK_CLASS}`}
            >
              {t("forgotPassword")}
            </Link>
          </div>

          <Button
            type="submit"
            form="login-form"
            className={`mt-1 ${EDITORIAL_PRIMARY_BUTTON_CLASS}`}
            disabled={loginMutation.isPending}
          >
            {loginMutation.isPending ? (
              <span className="relative z-10 inline-flex items-center gap-2">
                <Loader2 className="size-4 animate-spin" />
                <span>{t("submitting")}</span>
              </span>
            ) : (
              <>
                <span className="relative z-10">{t("submit")}</span>
                <EditorialPrimaryArrow />
              </>
            )}
          </Button>
        </FieldGroup>
      </form>

      <div className="relative my-6">
        <div className="absolute inset-0 flex items-center" aria-hidden="true">
          <div className="h-px w-full bg-[#090a0c]/12 dark:bg-white/10" />
        </div>
        <div className="relative flex justify-center">
          <span
            className="bg-[#ffffff] px-3 text-[11px] uppercase tracking-[0.08em] text-[#686c72] dark:bg-[#121416] dark:text-[#9a9fa5]"
            style={EDITORIAL_DIVIDER_TEXT_STYLE}
          >
            {t("orContinueWith")}
          </span>
        </div>
      </div>

      <Button
        variant="outline"
        type="button"
        onClick={() => clickGoogleLogin()}
        disabled={googleLinkMutation.isPending}
        className={EDITORIAL_OUTLINE_BUTTON_CLASS}
      >
        <GoogleBrandIcon />
        {tAction("google")}
      </Button>

      <p className="mt-6 text-center text-[13px] text-[#686c72] dark:text-[#9a9fa5]">
        {t("noAccount")}{" "}
        <Link href="/register" prefetch className={EDITORIAL_LINK_CLASS}>
          {t("signUp")}
        </Link>
      </p>
    </div>
  );
}
