import { Toaster } from "@repo/ui/components/shadcn/sonner";
import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import localFont from "next/font/local";
import { ThemeProvider } from "@/components/theme-provider";
import { getBrowserSocketUrl } from "@/configs/validate-env";
import { getServerAccessToken } from "@/lib/auth-session";
import authServerRequest from "@/apiRequests/auth.server";
import { NotificationProvider } from "@/providers/notification-provider";
import "./globals.css";
import QueryProvider from "@/providers/query-provider";

const beVietnamPro = localFont({
  src: "./fonts/be-vietnam-pro-latin-300-normal.ttf",
  variable: "--font-geist-sans",
});
const geistMono = localFont({
  src: "./fonts/Poppins-SemiBold.ttf",
  variable: "--font-geist-mono",
});

const chunkFive = localFont({
  src: "./fonts/chunk-five-latin-800-normal.ttf",
  variable: "--font-aquire",
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");

  return {
    title: t("title"),
    description: t("description"),
    icons: {
      icon: [{ url: "/frevia-mark.png", type: "image/png" }],
      apple: [{ url: "/frevia-mark.png" }],
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [accessToken, user, locale, messages] = await Promise.all([
    getServerAccessToken(),
    authServerRequest.getMe(),
    getLocale(),
    getMessages(),
  ]);
  const token = accessToken ?? null;

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400;500&family=Geist:wght@400;500&family=Inter:opsz,wght@14..32,400;14..32,500;14..32,600&display=swap"
        />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap"
        />
      </head>
      <body
        suppressHydrationWarning
        className={`${beVietnamPro.variable} ${geistMono.variable} ${chunkFive.variable} font-sans antialiased`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
        >
          <NextIntlClientProvider locale={locale} messages={messages}>
            <QueryProvider initialUser={user}>
              <NotificationProvider
                socketUrl={getBrowserSocketUrl()}
                token={token}
                currentUserId={user?.id ?? null}
              >
                {children}
              </NotificationProvider>
            </QueryProvider>
            <Toaster />
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
