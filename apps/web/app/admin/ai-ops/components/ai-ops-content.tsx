"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  recommendationApiRequest,
  type AiFeatureFlagItem,
} from "@/apiRequests/recommendation";
import { useActionPermission } from "@/hooks/use-action-permission";
import { Button } from "@repo/ui/components/shadcn/button";
import { Input } from "@repo/ui/components/shadcn/input";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import { AlertTriangle, Loader2, Power, RefreshCw } from "lucide-react";

export function AiOpsContent() {
  const t = useTranslations("adminAiOps");
  const { can } = useActionPermission();

  const canReindex = can("POST", "/api/recommendations/reindex");
  const canProcessOutbox = can("POST", "/api/recommendations/outbox/process");

  const [loading, setLoading] = useState(false);
  const [aiOffline, setAiOffline] = useState(false);
  const [offlineMessage, setOfflineMessage] = useState<string | null>(null);

  // UC-51.02 Feature Flags & Cache
  const [flags, setFlags] = useState<AiFeatureFlagItem[]>([]);
  const [reasonDrafts, setReasonDrafts] = useState<Record<string, string>>({});
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [clearingCacheScopes, setClearingCacheScopes] = useState<
    Record<string, boolean>
  >({});

  // Anti-spam cooldown locks per action key
  const [cooldowns, setCooldowns] = useState<Record<string, boolean>>({});
  const cooldownTimersRef = useRef<
    Record<string, ReturnType<typeof setTimeout>>
  >({});
  const inFlightRef = useRef<Set<string>>(new Set());

  const startCooldown = useCallback((key: string, ms: number) => {
    const existing = cooldownTimersRef.current[key];
    if (existing) clearTimeout(existing);
    setCooldowns((prev) => ({ ...prev, [key]: true }));
    cooldownTimersRef.current[key] = setTimeout(() => {
      delete cooldownTimersRef.current[key];
      setCooldowns((prev) => {
        if (!prev[key]) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }, ms);
  }, []);

  useEffect(() => {
    const timers = cooldownTimersRef.current;
    return () => {
      Object.values(timers).forEach(clearTimeout);
    };
  }, []);

  const loadFlags = useCallback(async () => {
    setLoading(true);
    try {
      const res = await recommendationApiRequest.adminGetFeatureFlags();
      setFlags(res.data.flags ?? []);
      setAiOffline(false);
      setOfflineMessage(null);
    } catch {
      setAiOffline(true);
      setOfflineMessage(t("offlineDesc"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadFlags();
  }, [loadFlags]);

  if (!canReindex && !canProcessOutbox) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{t("title")}</h1>
          <p className="text-muted-foreground mt-1">{t("subtitle")}</p>
        </div>
        <div className="rounded-lg border bg-card p-12 text-center text-muted-foreground">
          {t("accessDenied")}
        </div>
      </div>
    );
  }

  const handleToggleFlag = async (flag: AiFeatureFlagItem) => {
    const lockKey = `flag:${flag.feature_key}`;
    if (inFlightRef.current.has(lockKey) || cooldowns[lockKey]) {
      return;
    }
    inFlightRef.current.add(lockKey);
    setTogglingKey(flag.feature_key);
    try {
      const nextEnabled = !flag.is_enabled;
      const reason = reasonDrafts[flag.feature_key] ?? flag.reason ?? undefined;
      const res = await recommendationApiRequest.adminUpdateFeatureFlag(
        flag.feature_key,
        nextEnabled,
        reason,
      );
      setFlags((prev) =>
        prev.map((item) =>
          item.feature_key === flag.feature_key ? res.data.flag : item,
        ),
      );
      toastSuccess({
        message: t("flagToggleSuccess", {
          name: flag.display_name,
          state: nextEnabled ? t("flagEnabled") : t("flagDisabled"),
        }),
      });
      startCooldown(lockKey, 2_500);
    } catch {
      toastError({ message: t("flagToggleFailed") });
      startCooldown(lockKey, 2_500);
    } finally {
      inFlightRef.current.delete(lockKey);
      setTogglingKey(null);
    }
  };

  const handleClearCache = async (
    scope: "all" | "explanations" | "recommendations",
  ) => {
    const lockKey = `cache:${scope}`;
    if (inFlightRef.current.has(lockKey) || cooldowns[lockKey]) {
      return;
    }
    inFlightRef.current.add(lockKey);
    setClearingCacheScopes((prev) => ({ ...prev, [scope]: true }));
    try {
      const res = await recommendationApiRequest.adminClearCache(scope);
      toastSuccess({
        message: t("clearCacheSuccess", {
          explanations: res.data.cleared.explanations,
          recommendations: res.data.cleared.recommendations,
        }),
      });
      startCooldown(lockKey, 3_000);
    } catch {
      toastError({ message: t("clearCacheFailed") });
      startCooldown(lockKey, 2_500);
    } finally {
      inFlightRef.current.delete(lockKey);
      setClearingCacheScopes((prev) => ({ ...prev, [scope]: false }));
    }
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {t("title")}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">{t("subtitle")}</p>
        </div>

        <Button
          variant="outline"
          size="sm"
          disabled={loading}
          onClick={() => void loadFlags()}
          className="h-8 gap-1.5 text-xs self-start sm:self-auto"
        >
          <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
          {t("refresh")}
        </Button>
      </div>

      {/* Offline notice */}
      {aiOffline && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 flex items-start gap-3 text-sm text-destructive">
          <AlertTriangle className="size-4 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-medium text-xs sm:text-sm">{t("offlineTitle")}</p>
            <p className="text-xs text-destructive/80">
              {offlineMessage || t("offlineDesc")}
            </p>
          </div>
        </div>
      )}

      {/* Feature Controls & Cache */}
      <div className="space-y-5">
        {/* Feature Flags List */}
        <div className="rounded-lg border border-border bg-card divide-y divide-border">
          {flags.map((flag) => (
            <div
              key={flag.feature_key}
              className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`size-2 rounded-full shrink-0 ${
                      flag.is_enabled ? "bg-emerald-500" : "bg-destructive"
                    }`}
                  />
                  <span className="text-sm font-semibold text-foreground">
                    {flag.display_name}
                  </span>
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {flag.is_enabled ? t("flagEnabled") : t("flagDisabled")}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {flag.updated_at
                    ? t("flagUpdatedAt", {
                        time: new Date(flag.updated_at).toLocaleString(),
                      })
                    : t("flagDefault")}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 lg:w-[440px]">
                <Input
                  type="text"
                  placeholder={t("flagReasonPlaceholder")}
                  value={reasonDrafts[flag.feature_key] ?? flag.reason ?? ""}
                  onChange={(e) =>
                    setReasonDrafts((prev) => ({
                      ...prev,
                      [flag.feature_key]: e.target.value,
                    }))
                  }
                  className="h-8 text-xs flex-1"
                />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={
                    aiOffline ||
                    togglingKey === flag.feature_key ||
                    Boolean(cooldowns[`flag:${flag.feature_key}`])
                  }
                  onClick={() => void handleToggleFlag(flag)}
                  className={`h-8 text-xs gap-1.5 shrink-0 ${
                    flag.is_enabled
                      ? "text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
                      : "text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/10"
                  }`}
                >
                  {togglingKey === flag.feature_key ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Power className="size-3.5" />
                  )}
                  {flag.is_enabled ? t("flagDisableBtn") : t("flagEnableBtn")}
                </Button>
              </div>
            </div>
          ))}
        </div>

        {/* Cache Controls */}
        <div className="rounded-lg border border-border bg-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold text-foreground">
              {t("cacheTitle")}
            </h2>
            <p className="text-xs text-muted-foreground">{t("cacheDesc")}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={
                aiOffline ||
                Boolean(clearingCacheScopes["explanations"]) ||
                Boolean(cooldowns["cache:explanations"])
              }
              onClick={() => void handleClearCache("explanations")}
              className="h-8 text-xs gap-1.5"
            >
              {clearingCacheScopes["explanations"] && (
                <Loader2 className="size-3.5 animate-spin" />
              )}
              {t("clearExplanationsBtn")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={
                aiOffline ||
                Boolean(clearingCacheScopes["recommendations"]) ||
                Boolean(cooldowns["cache:recommendations"])
              }
              onClick={() => void handleClearCache("recommendations")}
              className="h-8 text-xs gap-1.5"
            >
              {clearingCacheScopes["recommendations"] && (
                <Loader2 className="size-3.5 animate-spin" />
              )}
              {t("clearRecommendationsBtn")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={
                aiOffline ||
                Boolean(clearingCacheScopes["all"]) ||
                Boolean(cooldowns["cache:all"])
              }
              onClick={() => void handleClearCache("all")}
              className="h-8 text-xs gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
            >
              {clearingCacheScopes["all"] && (
                <Loader2 className="size-3.5 animate-spin" />
              )}
              {t("clearAllCacheBtn")}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
