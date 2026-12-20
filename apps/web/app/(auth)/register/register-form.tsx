"use client";

import { useGoogleLink, useRegister, useSendOtp } from "@/hooks/use-auth";
import { ApiFail } from "@/lib/http";
import { handleErrorApi } from "@/lib/utils";
import { useTranslatedResolver } from "@/lib/form-resolver";
import { Button } from "@repo/ui/components/shadcn/button";
import { Checkbox } from "@repo/ui/components/shadcn/checkbox";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@repo/ui/components/shadcn/field";
import { Input } from "@repo/ui/components/shadcn/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@repo/ui/components/shadcn/input-group";
import {
  RadioGroup,
  RadioGroupItem,
} from "@repo/ui/components/shadcn/radio-group";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import { RegisterBodySchema, RoleName } from "@shared/types";
import { Eye, EyeOff, Loader2 } from "@/components/icons";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import type * as z from "zod";
import {
  EDITORIAL_CHECKBOX_CLASS,
  EDITORIAL_DIVIDER_TEXT_STYLE,
  EDITORIAL_FIELD_LABEL_CLASS,
  EDITORIAL_INPUT_CLASS,
  EDITORIAL_LINK_CLASS,
  EDITORIAL_OTP_BUTTON_CLASS,
  EDITORIAL_OTP_GROUP_CLASS,
  EDITORIAL_OTP_INPUT_CLASS,
  EDITORIAL_OUTLINE_BUTTON_CLASS,
  EDITORIAL_PASSWORD_TOGGLE_CLASS,
  EDITORIAL_PRIMARY_BUTTON_CLASS,
  EDITORIAL_ROLE_CARD_CLASS,
  EditorialPrimaryArrow,
  GoogleBrandIcon,
} from "../components/auth-editorial";

export function RegisterForm() {
  const router = useRouter();
  const t = useTranslations("auth.register");
  const tField = useTranslations("auth.fields");
  const tAction = useTranslations("auth.actions");

  const registerMutation = useRegister();
  const sendOtpMutation = useSendOtp();
  const googleLinkMutation = useGoogleLink();
  const tLogin = useTranslations("auth.login");

  const [isTermsAccepted, setIsTermsAccepted] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  useEffect(() => {
    if (countdown <= 0) {
      return;
    }

    const interval = setInterval(() => {
      setCountdown((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [countdown]);

  const form = useForm<z.infer<typeof RegisterBodySchema>>({
    resolver: useTranslatedResolver<z.infer<typeof RegisterBodySchema>>(
      RegisterBodySchema,
    ),
    defaultValues: {
      email: "",
      password: "",
      confirmPassword: "",
      code: "",
      fullName: "",
      role: RoleName.FREELANCER,
    },
  });

  function onSubmit(payload: z.infer<typeof RegisterBodySchema>) {
    registerMutation.mutate(payload, {
      onSuccess: (response) => {
        if (response.success) {
          toastSuccess({ message: t("success") });
          form.reset();
          router.push("/login");
        }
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

  function clickGoogleRegister() {
    const selectedRole = form.watch("role");
    googleLinkMutation.mutate(selectedRole, {
      onSuccess: (response) => {
        if (response.success) {
          window.location.href = response.data.url;
        }
      },
      onError: () => {
        toastError({ message: tLogin("googleLinkFailed"), duration: 3000 });
      },
    });
  }

  async function sendOtp() {
    const isEmailValid = await form.trigger("email");
    if (!isEmailValid) return;

    sendOtpMutation.mutate(
      {
        email: form.getValues("email"),
        type: "EMAIL_VERIFICATION",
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
      <form id="register-form" onSubmit={form.handleSubmit(onSubmit)}>
        <FieldGroup className="gap-3.5">
          <Controller
            name="fullName"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="register-full-name" className={EDITORIAL_FIELD_LABEL_CLASS}>
                  {tField("fullName")}
                </FieldLabel>
                <Input
                  {...field}
                  id="register-full-name"
                  aria-invalid={fieldState.invalid}
                  placeholder={t("fullNamePlaceholder")}
                  autoComplete="name"
                  className={EDITORIAL_INPUT_CLASS}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="email"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="register-email" className={EDITORIAL_FIELD_LABEL_CLASS}>
                  {tField("email")}
                </FieldLabel>
                <Input
                  {...field}
                  id="register-email"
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

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Controller
              name="password"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="register-password" className={EDITORIAL_FIELD_LABEL_CLASS}>
                    {tField("password")}
                  </FieldLabel>
                  <div className="relative">
                    <Input
                      {...field}
                      id="register-password"
                      type={showPassword ? "text" : "password"}
                      aria-invalid={fieldState.invalid}
                      placeholder={t("passwordPlaceholder")}
                      autoComplete="new-password"
                      className={`${EDITORIAL_INPUT_CLASS} pr-10`}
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

            <Controller
              name="confirmPassword"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="register-confirm-password" className={EDITORIAL_FIELD_LABEL_CLASS}>
                    {tField("confirmPassword")}
                  </FieldLabel>
                  <div className="relative">
                    <Input
                      {...field}
                      id="register-confirm-password"
                      type={showConfirmPassword ? "text" : "password"}
                      aria-invalid={fieldState.invalid}
                      placeholder={t("confirmPasswordPlaceholder")}
                      autoComplete="new-password"
                      className={`${EDITORIAL_INPUT_CLASS} pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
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
          </div>

          <Controller
            name="code"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="register-otp" className={EDITORIAL_FIELD_LABEL_CLASS}>
                  {tField("otpCode")}
                </FieldLabel>
                <InputGroup className={EDITORIAL_OTP_GROUP_CLASS}>
                  <InputGroupInput
                    {...field}
                    id="register-otp"
                    placeholder={tField("otpPlaceholder")}
                    maxLength={6}
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, "");
                      field.onChange(value);
                    }}
                    aria-invalid={fieldState.invalid}
                    className={EDITORIAL_OTP_INPUT_CLASS}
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

          <Controller
            name="role"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid} className="gap-2.5">
                <FieldLabel className={EDITORIAL_FIELD_LABEL_CLASS}>
                  {t("intent")}
                </FieldLabel>
                <RadioGroup
                  value={field.value}
                  onValueChange={field.onChange}
                  className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
                >
                  <FieldLabel
                    htmlFor="role-freelancer"
                    className={EDITORIAL_ROLE_CARD_CLASS}
                  >
                    <Field orientation="horizontal" className="items-start gap-2">
                      <FieldContent className="gap-0.5">
                        <FieldTitle className="text-[13px] font-medium text-[#090a0c] dark:text-[#f0f2f5]">
                          {t("findWorkTitle")}
                        </FieldTitle>
                        <FieldDescription className="text-[12px] leading-snug text-[#686c72] dark:text-[#9a9fa5]">
                          {t("findWorkDescription")}
                        </FieldDescription>
                      </FieldContent>
                      <RadioGroupItem
                        checked={field.value === RoleName.FREELANCER}
                        value={RoleName.FREELANCER}
                        id="role-freelancer"
                      />
                    </Field>
                  </FieldLabel>
                  <FieldLabel
                    htmlFor="role-client"
                    className={EDITORIAL_ROLE_CARD_CLASS}
                  >
                    <Field orientation="horizontal" className="items-start gap-2">
                      <FieldContent className="gap-0.5">
                        <FieldTitle className="text-[13px] font-medium text-[#090a0c] dark:text-[#f0f2f5]">
                          {t("hireTalentTitle")}
                        </FieldTitle>
                        <FieldDescription className="text-[12px] leading-snug text-[#686c72] dark:text-[#9a9fa5]">
                          {t("hireTalentDescription")}
                        </FieldDescription>
                      </FieldContent>
                      <RadioGroupItem
                        value={RoleName.CLIENT}
                        id="role-client"
                      />
                    </Field>
                  </FieldLabel>
                </RadioGroup>
              </Field>
            )}
          />

          <Field orientation="horizontal" className="items-start gap-2.5 pt-0.5">
            <Checkbox
              id="terms-checkbox"
              checked={isTermsAccepted}
              onCheckedChange={(checked) =>
                setIsTermsAccepted(checked === true)
              }
              className={`mt-0.5 ${EDITORIAL_CHECKBOX_CLASS}`}
            />
            <div
              className="cursor-pointer select-none text-[12.5px] font-normal leading-snug text-[#686c72] dark:text-[#9a9fa5]"
              onClick={(e) => {
                if ((e.target as HTMLElement).closest("a")) return;
                setIsTermsAccepted((prev) => !prev);
              }}
            >
              {t.rich("acceptTerms", {
                userAgreementLink: (chunks) => (
                  <Link
                    href="/user-agreement"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={EDITORIAL_LINK_CLASS}
                  >
                    {chunks}
                  </Link>
                ),
                privacyPolicyLink: (chunks) => (
                  <Link
                    href="/privacy-policy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={EDITORIAL_LINK_CLASS}
                  >
                    {chunks}
                  </Link>
                ),
              })}
            </div>
          </Field>
        </FieldGroup>
      </form>

      <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
        <Button
          type="button"
          variant="outline"
          className={`${EDITORIAL_OUTLINE_BUTTON_CLASS} sm:w-auto sm:min-w-[108px]`}
          onClick={() => {
            form.reset();
            setIsTermsAccepted(false);
            setCountdown(0);
            setShowPassword(false);
            setShowConfirmPassword(false);
          }}
        >
          {tAction("reset")}
        </Button>
        <Button
          type="submit"
          form="register-form"
          className={`${EDITORIAL_PRIMARY_BUTTON_CLASS} flex-1`}
          disabled={!isTermsAccepted || registerMutation.isPending}
        >
          {registerMutation.isPending ? (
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

      <div className="relative my-5">
        <div className="absolute inset-0 flex items-center" aria-hidden="true">
          <div className="h-px w-full bg-[#090a0c]/12 dark:bg-white/10" />
        </div>
        <div className="relative flex justify-center">
          <span
            className="bg-[#ffffff] px-3 text-[11px] uppercase tracking-[0.08em] text-[#686c72] dark:bg-[#121416] dark:text-[#9a9fa5]"
            style={EDITORIAL_DIVIDER_TEXT_STYLE}
          >
            {tLogin("orContinueWith")}
          </span>
        </div>
      </div>

      <Button
        variant="outline"
        type="button"
        onClick={clickGoogleRegister}
        disabled={googleLinkMutation.isPending}
        className={EDITORIAL_OUTLINE_BUTTON_CLASS}
      >
        <GoogleBrandIcon />
        {tAction("google")}
      </Button>

      <p className="mt-5 text-center text-[13px] text-[#686c72] dark:text-[#9a9fa5]">
        {t("haveAccount")}{" "}
        <Link href="/login" prefetch className={EDITORIAL_LINK_CLASS}>
          {t("logIn")}
        </Link>
      </p>
    </div>
  );
}
