"use client";

import { useForgotPassword, useSendOtp } from "@/hooks/use-auth";
import { ApiFail } from "@/lib/http";
import { handleErrorApi } from "@/lib/utils";
import { useTranslatedResolver } from "@/lib/form-resolver";
import { Button } from "@repo/ui/components/shadcn/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@repo/ui/components/shadcn/field";
import { Input } from "@repo/ui/components/shadcn/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@repo/ui/components/shadcn/input-group";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import {
  ForgotPasswordBodySchema,
  TypeOfVerificationCode,
} from "@shared/types";
import { Eye, EyeOff, Loader2 } from "@/components/icons";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import type * as z from "zod";
import {
  EDITORIAL_FIELD_LABEL_CLASS,
  EDITORIAL_INPUT_CLASS,
  EDITORIAL_LINK_CLASS,
  EDITORIAL_OTP_BUTTON_CLASS,
  EDITORIAL_OTP_GROUP_CLASS,
  EDITORIAL_OTP_INPUT_CLASS,
  EDITORIAL_OUTLINE_BUTTON_CLASS,
  EDITORIAL_PASSWORD_TOGGLE_CLASS,
  EDITORIAL_PRIMARY_BUTTON_CLASS,
  EditorialPrimaryArrow,
} from "../components/auth-editorial";

export function ForgotPasswordForm() {
  const router = useRouter();
  const t = useTranslations("auth.forgotPassword");
  const tField = useTranslations("auth.fields");
  const tAction = useTranslations("auth.actions");
  const [countdown, setCountdown] = useState(0);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  const sendOtpMutation = useSendOtp();
  const forgotPasswordMutation = useForgotPassword();

  useEffect(() => {
    if (countdown <= 0) {
      return;
    }

    const interval = setInterval(() => {
      setCountdown((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [countdown]);

  const form = useForm<z.infer<typeof ForgotPasswordBodySchema>>({
    resolver: useTranslatedResolver<z.infer<typeof ForgotPasswordBodySchema>>(
      ForgotPasswordBodySchema,
    ),
    defaultValues: {
      email: "",
      code: "",
      newPassword: "",
      confirmNewPassword: "",
    },
  });

  function onSubmit(payload: z.infer<typeof ForgotPasswordBodySchema>) {
    forgotPasswordMutation.mutate(payload, {
      onSuccess: (response) => {
        if (response.success) {
          toastSuccess({ message: response.data.message });
        }
        form.reset();
        router.push("/login");
      },
      onError: (error) => {
        if (error instanceof ApiFail) {
          handleErrorApi({ error: error.response, setError: form.setError });
        } else {
          toastError({ message: t("failed"), duration: 3000 });
        }
      },
    });
  }

  async function sendOtp() {
    const isEmailValid = await form.trigger("email");
    if (!isEmailValid) return;

    sendOtpMutation.mutate(
      {
        email: form.getValues("email"),
        type: TypeOfVerificationCode.PASSWORD_RESET,
      },
      {
        onSuccess: (response) => {
          if (response.success) {
            toastSuccess({ message: response.data.message });
            setCountdown(60);
          }
        },
        onError: (error) => {
          if (error instanceof ApiFail) {
            handleErrorApi({ error: error.response, setError: form.setError });
          } else {
            toastError({ message: t("sendOtpFailed"), duration: 3000 });
          }
        },
      },
    );
  }

  return (
    <div>
      <form id="forgot-password-form" onSubmit={form.handleSubmit(onSubmit)}>
        <FieldGroup className="gap-4">
          <Controller
            name="email"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="forgot-password-email" className={EDITORIAL_FIELD_LABEL_CLASS}>
                  {tField("email")}
                </FieldLabel>
                <Input
                  {...field}
                  id="forgot-password-email"
                  type="email"
                  aria-invalid={fieldState.invalid}
                  placeholder={tField("emailPlaceholder")}
                  autoComplete="email"
                  className={EDITORIAL_INPUT_CLASS}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="newPassword"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="forgot-password-new-password" className={EDITORIAL_FIELD_LABEL_CLASS}>
                  {tField("newPassword")}
                </FieldLabel>
                <div className="relative">
                  <Input
                    {...field}
                    id="forgot-password-new-password"
                    type={showNewPassword ? "text" : "password"}
                    aria-invalid={fieldState.invalid}
                    placeholder={t("newPasswordPlaceholder")}
                    autoComplete="new-password"
                    className={`${EDITORIAL_INPUT_CLASS} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className={EDITORIAL_PASSWORD_TOGGLE_CLASS}
                    aria-label={
                      showNewPassword
                        ? tAction("hideNewPassword")
                        : tAction("showNewPassword")
                    }
                  >
                    {showNewPassword ? (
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

          <Controller
            name="confirmNewPassword"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="forgot-password-confirm-password" className={EDITORIAL_FIELD_LABEL_CLASS}>
                  {tField("confirmPassword")}
                </FieldLabel>
                <div className="relative">
                  <Input
                    {...field}
                    id="forgot-password-confirm-password"
                    type={showConfirmPassword ? "text" : "password"}
                    aria-invalid={fieldState.invalid}
                    placeholder={t("confirmPasswordPlaceholder")}
                    autoComplete="new-password"
                    className={`${EDITORIAL_INPUT_CLASS} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setShowConfirmPassword(!showConfirmPassword)
                    }
                    className={EDITORIAL_PASSWORD_TOGGLE_CLASS}
                    aria-label={
                      showConfirmPassword
                        ? tAction("hideConfirmPassword")
                        : tAction("showConfirmPassword")
                    }
                  >
                    {showConfirmPassword ? (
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

          <Controller
            name="code"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="forgot-password-otp" className={EDITORIAL_FIELD_LABEL_CLASS}>
                  {tField("otpCode")}
                </FieldLabel>
                <InputGroup className={EDITORIAL_OTP_GROUP_CLASS}>
                  <InputGroupInput
                    {...field}
                    id="forgot-password-otp"
                    placeholder={tField("otpPlaceholder")}
                    maxLength={6}
                    aria-invalid={fieldState.invalid}
                    className={EDITORIAL_OTP_INPUT_CLASS}
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, "");
                      field.onChange(value);
                    }}
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      type="button"
                      variant="secondary"
                      className={EDITORIAL_OTP_BUTTON_CLASS}
                      onClick={() => sendOtp()}
                      disabled={countdown > 0 || sendOtpMutation.isPending}
                    >
                      {sendOtpMutation.isPending ? (
                        <>
                          <Loader2 className="size-3.5 animate-spin" />
                          <span>{tAction("sending")}</span>
                        </>
                      ) : countdown > 0 ? (
                        tAction("resendIn", { seconds: countdown })
                      ) : (
                        tAction("sendOtp")
                      )}
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </FieldGroup>
      </form>

      <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
        <Button
          type="button"
          variant="outline"
          className={`${EDITORIAL_OUTLINE_BUTTON_CLASS} sm:w-auto sm:min-w-[108px]`}
          onClick={() => {
            form.reset();
            setCountdown(0);
            setShowNewPassword(false);
            setShowConfirmPassword(false);
          }}
        >
          {tAction("reset")}
        </Button>
        <Button
          type="submit"
          form="forgot-password-form"
          className={`${EDITORIAL_PRIMARY_BUTTON_CLASS} flex-1`}
          disabled={forgotPasswordMutation.isPending}
        >
          {forgotPasswordMutation.isPending ? (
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
      </div>

      <p className="mt-6 text-center text-[13px] text-[#686c72] dark:text-[#9a9fa5]">
        {t("rememberPassword")}{" "}
        <Link href="/login" className={EDITORIAL_LINK_CLASS}>
          {t("logIn")}
        </Link>
      </p>
    </div>
  );
}
