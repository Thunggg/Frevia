import { ApiError, ApiSuccess } from "@shared/types";

export function extractApiErrorMessage(
  response: unknown,
  fallback = "Request failed",
): string {
  if (!response || typeof response !== "object") return fallback;
  const resp = response as {
    error?: {
      message?: unknown;
      details?: unknown;
    } | string;
    message?: unknown;
  };

  if (typeof resp.error === "object" && resp.error !== null) {
    const { details, message } = resp.error;
    if (Array.isArray(details)) {
      const detailMessages = details
        .map((item) => {
          if (typeof item === "string") return item.trim();
          if (item && typeof item === "object" && "message" in item) {
            return String((item as { message: unknown }).message ?? "").trim();
          }
          return "";
        })
        .filter(Boolean);
      if (detailMessages.length > 0) {
        return Array.from(new Set(detailMessages)).join(", ");
      }
    } else if (typeof details === "string" && details.trim()) {
      return details.trim();
    }

    if (typeof message === "string" && message.trim()) {
      return message.trim();
    }
  } else if (typeof resp.error === "string" && resp.error.trim()) {
    return resp.error.trim();
  }

  if (typeof resp.message === "string" && resp.message.trim()) {
    return resp.message.trim();
  }

  return fallback;
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiFail) {
    return extractApiErrorMessage(error.response, error.message || fallback);
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

export class ApiFail extends Error {
  readonly response: ApiError;
  readonly status: number;

  constructor(response: ApiError, status: number) {
    // Ưu tiên error.details[].message (nơi BFF dịch key i18n), rơi về error.message / message
    super(extractApiErrorMessage(response));
    this.response = response;
    this.status = status;
  }
}

export const request = async <T>(
  method: "GET" | "POST" | "PUT" | "DELETE" | "PATCH",
  url: string,
  body?: object | FormData,
  isRequestToProxyAPI: boolean = true,
): Promise<ApiSuccess<T>> => {
  // chuẩn hóa lại url người dùng gửi lên
  const formatUrl = url.startsWith("/") ? url : `/${url}`;

  const fullUrl = isRequestToProxyAPI ? `/api/backend${formatUrl}` : formatUrl;

  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const headers: Record<string, string> = {};
  if (!isFormData) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(fullUrl, {
    method,
    headers,
    body: body
      ? isFormData
        ? body
        : JSON.stringify(body)
      : undefined,
  });

  const rawText = await res.text().catch(() => "");
  let data: unknown;

  try {
    data = rawText ? JSON.parse(rawText) : null;
  } catch {
    throw new ApiFail(
      {
        success: false,
        error: {
          code: String(res.status),
          message: rawText
            ? `Response is not valid JSON: ${rawText.slice(0, 300)}`
            : "Response is not valid JSON",
        },
        timestamp: new Date().toISOString(),
      },
      res.status,
    );
  }

  if (!res.ok) {
    if (typeof window !== "undefined") {
      const isAuthPage =
        window.location.pathname.startsWith("/login") ||
        window.location.pathname.startsWith("/register") ||
        window.location.pathname.startsWith("/forgot-password");

      // Khách vãng lai trên trang public gọi /auth/me bị 401 là bình thường — không ép chuyển về /login.
      const isSessionProbe =
        formatUrl === "/auth/me" || formatUrl === "/api/auth/me";

      const errData = data as ApiError | undefined;
      const isBannedError =
        errData?.error?.message === "Error.UserBanned" ||
        (typeof errData?.error?.message === "string" &&
          (errData.error.message.toLowerCase().includes("khoá") ||
            errData.error.message.toLowerCase().includes("banned")));

      if (
        ((res.status === 401 && !isSessionProbe) ||
          (res.status === 403 && isBannedError)) &&
        !isAuthPage
      ) {
        window.location.href = `/login?redirect=${encodeURIComponent(
          window.location.pathname + window.location.search,
        )}`;
      }
    }

    throw new ApiFail(data as ApiError, res.status);
  }

  return data as ApiSuccess<T>;
};

export const http = {
  get: <T>(url: string, isRequestToProxyAPI: boolean = true) => {
    return request<T>("GET", url, undefined, isRequestToProxyAPI);
  },

  post: <T>(url: string, body: object | FormData, isRequestToProxyAPI: boolean = true) => {
    return request<T>("POST", url, body, isRequestToProxyAPI);
  },

  put: <T>(url: string, body: object | FormData, isRequestToProxyAPI: boolean = true) => {
    return request<T>("PUT", url, body, isRequestToProxyAPI);
  },

  patch: <T>(
    url: string,
    body: object | FormData,
    isRequestToProxyAPI: boolean = true,
  ) => {
    return request<T>("PATCH", url, body, isRequestToProxyAPI);
  },

  delete: <T>(
    url: string,
    body?: object | FormData,
    isRequestToProxyAPI: boolean = true,
  ) => {
    return request<T>("DELETE", url, body, isRequestToProxyAPI);
  },
};
