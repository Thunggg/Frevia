import {
  ForgotPasswordBodyType,
  GetAuthorizationUrlResType,
  GetMeResType,
  JoinRoleBodyType,
  LoginBodyType,
  LoginResType,
  MessageResType,
  RegisterBodyType,
  RegisterResType,
  SendOTPBodyType,
  SwitchRoleBodyType,
} from "@shared/types";
import { http } from "@/lib/http";

export const authApiRequest = {
  login: (body: LoginBodyType) =>
    http.post<LoginResType>("/api/auth/login", body, false),

  register: (body: RegisterBodyType) =>
    http.post<RegisterResType>("/api/auth/register", body),

  sendOtp: (body: SendOTPBodyType) =>
    http.post<MessageResType>("/api/auth/otp", body),

  forgotPassword: (body: ForgotPasswordBodyType) =>
    http.post<MessageResType>("/api/auth/forgot-password", body),

  getGoogleLink: (input?: string | { role?: string; redirect?: string }) => {
    const options = typeof input === "string" ? { role: input } : input;
    const params = new URLSearchParams();
    if (options?.role) {
      params.set("role", options.role);
    }
    if (options?.redirect) {
      params.set("redirect", options.redirect);
    }
    const qs = params.toString();
    return http.get<GetAuthorizationUrlResType>(
      qs ? `/api/auth/google-link?${qs}` : "/api/auth/google-link",
    );
  },

  me: () => http.get<GetMeResType>("/api/auth/me"),

  switchRole: (body: SwitchRoleBodyType) =>
    http.post<{ roleName: string }>("/api/auth/switch-role", body, false),

  joinRole: (body: JoinRoleBodyType) =>
    http.post<{ roleName: string }>("/api/auth/join-role", body, false),
};
