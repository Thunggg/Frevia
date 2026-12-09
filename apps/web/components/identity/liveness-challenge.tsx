"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { accountProfileApi } from "@/apiRequests/account-profile";
import { useActionPermission } from "@/hooks/use-action-permission";
import { Button } from "@repo/ui/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/shadcn/dialog";
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  RotateCcw,
  ScanFace,
  ShieldCheck,
  Sparkles,
  Square,
  Sun,
  UserCheck,
} from "lucide-react";

const STRAIGHT_MAX = 12;
const TURN_MIN = 18;
const PITCH_ROLL_MAX = 15;
const POLL_MS = 550;
const HOLD_SECONDS = 3;
const SESSION_TIMEOUT_MS = 90_000;

const CANVAS_WIDTH = 320;
const CANVAS_HEIGHT = 400;
const OVAL_CX = 160;
const OVAL_CY = 186;
const OVAL_RX = 106;
const OVAL_RY = 148;

const PHASE_KEYS = [
  "phaseStraight",
  "phaseLeft",
  "phaseRight",
  "phaseLight",
] as const;

type StatusKey =
  | "opening"
  | "noFace"
  | "partialFace"
  | "occludedFace"
  | "occludedGlasses"
  | "occludedMask"
  | "occludedHair"
  | "occludedEars"
  | "occludedBlurry"
  | "occludedMultipleFaces"
  | "occludedTooDark"
  | "occludedOverexposed"
  | "occludedTooFar"
  | "occludedTooClose"
  | "occludedEyesClosed"
  | "occludedSmiling"
  | "headNotLevel"
  | "straightHint"
  | "turnLeftHint"
  | "turnRightHint"
  | "turnLeftWrong"
  | "turnRightWrong"
  | "lightHint"
  | "done"
  | "error";

const OCCLUSION_REASON_MAP: Record<string, StatusKey> = {
  glasses: "occludedGlasses",
  mask_or_lower_face: "occludedMask",
  hair_or_eyebrows: "occludedHair",
  ears_covered: "occludedEars",
  blurry: "occludedBlurry",
  multiple_faces: "occludedMultipleFaces",
  too_dark: "occludedTooDark",
  overexposed: "occludedOverexposed",
  too_far: "occludedTooFar",
  too_close: "occludedTooClose",
  eyes_closed: "occludedEyesClosed",
  smiling: "occludedSmiling",
};

export function LivenessChallenge({
  onComplete,
  onBeforeStart,
}: {
  onComplete: (frames: File[]) => void;
  onBeforeStart?: () => boolean;
}) {
  const t = useTranslations("accountProfile");
  const { can } = useActionPermission();
  const canLivenessPose = can(
    "POST",
    "/api/identity-verifications/liveness-pose",
  );
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const holdStartRef = useRef<number | null>(null);
  const sessionTimeoutRef = useRef<number | null>(null);
  const lightTimerRef = useRef<number | null>(null);
  const phaseRef = useRef(0);
  const lightStartedRef = useRef(false);
  const framesRef = useRef<File[]>([]);
  const busyRef = useRef(false);
  const doneRef = useRef(false);
  const mountedRef = useRef(true);
  const startingRef = useRef(false);
  const previewUrlRef = useRef<string | null>(null);
  const tRef = useRef(t);
  tRef.current = t;
  const tickRef = useRef<() => Promise<void>>(async () => {});

  const [running, setRunning] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [liveYaw, setLiveYaw] = useState<number | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<{ key: StatusKey; message?: string }>({
    key: "opening",
  });
  const [error, setError] = useState<string | null>(null);

  const revokePreview = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewUrl(null);
  }, []);

  const resetHold = useCallback(() => {
    holdStartRef.current = null;
    if (countdownTimerRef.current) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setCountdown(0);
  }, []);

  /**
   * Track how long the user has held the required pose cleanly.
   * Shows a smooth 3 -> 2 -> 1 countdown and returns true only once
   * HOLD_SECONDS (3s) have elapsed without any occlusion or pose break.
   */
  const advanceHold = useCallback((): boolean => {
    const now = Date.now();
    if (holdStartRef.current === null) {
      holdStartRef.current = now;
      setCountdown(HOLD_SECONDS);
      if (countdownTimerRef.current) {
        window.clearInterval(countdownTimerRef.current);
      }
      countdownTimerRef.current = window.setInterval(() => {
        if (!mountedRef.current || holdStartRef.current === null) return;
        const remainingMs = HOLD_SECONDS * 1000 - (Date.now() - holdStartRef.current);
        const secs = Math.max(1, Math.ceil(remainingMs / 1000));
        setCountdown(secs);
      }, 150);
      return false;
    }
    const elapsed = now - holdStartRef.current;
    if (elapsed >= HOLD_SECONDS * 1000) {
      resetHold();
      return true;
    }
    return false;
  }, [resetHold]);

  const stop = useCallback(() => {
    if (lightTimerRef.current) {
      window.clearTimeout(lightTimerRef.current);
      lightTimerRef.current = null;
    }
    lightStartedRef.current = false;
    if (sessionTimeoutRef.current) {
      window.clearTimeout(sessionTimeoutRef.current);
      sessionTimeoutRef.current = null;
    }
    resetHold();
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setRunning(false);
  }, [resetHold]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stop();
      revokePreview();
    };
  }, [stop, revokePreview]);

  /**
   * Capture a 4:5 portrait frame matching the banking oval viewport,
   * blurring the surrounding area outside the oval so only the single
   * centered face is detected by the AI pipeline.
   */
  const grabFrame = useCallback((): Promise<File | null> => {
    return new Promise((resolve) => {
      const video = videoRef.current;
      if (!video || !video.videoWidth || !video.videoHeight) {
        return resolve(null);
      }
      const canvas = document.createElement("canvas");
      canvas.width = CANVAS_WIDTH;
      canvas.height = CANVAS_HEIGHT;
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(null);

      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const targetAspect = CANVAS_WIDTH / CANVAS_HEIGHT;
      let srcW = vw;
      let srcH = vh;
      if (vw / vh > targetAspect) {
        srcW = vh * targetAspect;
      } else {
        srcH = vw / targetAspect;
      }
      const sx = (vw - srcW) / 2;
      const sy = (vh - srcH) / 2;

      // 1) Draw blurred surrounding background
      ctx.save();
      if ("filter" in ctx) {
        ctx.filter = "blur(16px) brightness(0.65)";
      }
      ctx.drawImage(video, sx, sy, srcW, srcH, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.restore();

      // 2) Draw sharp face inside the centered oval
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(
        OVAL_CX,
        OVAL_CY,
        OVAL_RX + 6,
        OVAL_RY + 6,
        0,
        0,
        Math.PI * 2,
      );
      ctx.clip();
      ctx.filter = "none";
      ctx.drawImage(video, sx, sy, srcW, srcH, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.restore();

      canvas.toBlob(
        (blob) => {
          if (!blob) return resolve(null);
          const name = `liveness_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.jpg`;
          resolve(new File([blob], name, { type: "image/jpeg" }));
        },
        "image/jpeg",
        0.82,
      );
    });
  }, []);

  const collect = useCallback(
    async (keep: number) => {
      for (let i = 0; i < keep; i++) {
        const frame = await grabFrame();
        if (frame) framesRef.current.push(frame);
        if (i < keep - 1) await new Promise((r) => setTimeout(r, 120));
      }
    },
    [grabFrame],
  );

  const tick = useCallback(async () => {
    if (busyRef.current || doneRef.current || !canLivenessPose) return;
    busyRef.current = true;
    try {
      const frame = await grabFrame();
      if (!frame) return;
      const refFrame = phaseRef.current >= 1 ? framesRef.current[0] : undefined;
      const response = await accountProfileApi.livenessPose(frame, refFrame);
      const pose = response.data;
      if (!pose.face_found || pose.yaw == null) {
        resetHold();
        setLiveYaw(null);
        if (lightTimerRef.current) {
          window.clearTimeout(lightTimerRef.current);
          lightTimerRef.current = null;
          lightStartedRef.current = false;
        }
        if (pose.occluded) {
          if (phaseRef.current >= 1) {
            framesRef.current = [];
            phaseRef.current = 0;
            setPhaseIdx(0);
          }
          const key =
            (pose.occlusion_reason && OCCLUSION_REASON_MAP[pose.occlusion_reason]) ||
            "occludedFace";
          setStatus({ key });
        } else {
          setStatus({ key: pose.partial_face ? "partialFace" : "noFace" });
        }
        return;
      }
      if (pose.same_person === false) {
        resetHold();
        framesRef.current = [];
        phaseRef.current = 0;
        setPhaseIdx(0);
        setLiveYaw(null);
        setError(tRef.current("liveness.faceChangedError"));
        stop();
        return;
      }
      setLiveYaw(pose.yaw);
      const phase = phaseRef.current;

      if (phase === 0) {
        const levelOk =
          Math.abs(pose.pitch ?? 0) <= PITCH_ROLL_MAX &&
          Math.abs(pose.roll ?? 0) <= PITCH_ROLL_MAX;
        if (Math.abs(pose.yaw) <= STRAIGHT_MAX && levelOk) {
          setStatus({ key: "straightHint" });
          if (advanceHold()) {
            framesRef.current.push(frame);
            await collect(1);
            phaseRef.current = 1;
            setPhaseIdx(1);
            setStatus({ key: "turnLeftHint" });
          }
        } else if (Math.abs(pose.yaw) <= STRAIGHT_MAX && !levelOk) {
          resetHold();
          setStatus({ key: "headNotLevel" });
        } else {
          resetHold();
          setStatus({ key: "straightHint" });
        }
      } else if (phase === 1) {
        // Convention: yaw > 0 => user turned head to their own LEFT.
        if (pose.yaw >= TURN_MIN) {
          setStatus({ key: "turnLeftHint" });
          if (advanceHold()) {
            framesRef.current.push(frame);
            await collect(1);
            phaseRef.current = 2;
            setPhaseIdx(2);
            setStatus({ key: "turnRightHint" });
          }
        } else if (pose.yaw <= -TURN_MIN) {
          resetHold();
          setStatus({ key: "turnLeftWrong" });
        } else {
          resetHold();
          setStatus({ key: "turnLeftHint" });
        }
      } else if (phase === 2) {
        // Phase 2 requires a RIGHT turn.
        if (pose.yaw <= -TURN_MIN) {
          setStatus({ key: "turnRightHint" });
          if (advanceHold()) {
            framesRef.current.push(frame);
            await collect(1);
            phaseRef.current = 3;
            setPhaseIdx(3);
            setStatus({ key: "lightHint" });
            if (!lightStartedRef.current) {
              lightStartedRef.current = true;
              lightTimerRef.current = window.setTimeout(() => {
                lightTimerRef.current = null;
                void (async () => {
                  if (!mountedRef.current || doneRef.current || phaseRef.current !== 3) {
                    return;
                  }
                  const finalFrame = await grabFrame();
                  if (!finalFrame) return;
                  const refFrame = framesRef.current[0];
                  try {
                    const verifyRes = await accountProfileApi.livenessPose(finalFrame, refFrame);
                    const verifyPose = verifyRes.data;
                    if (!verifyPose.face_found || verifyPose.occluded || verifyPose.partial_face) {
                      lightStartedRef.current = false;
                      framesRef.current = [];
                      phaseRef.current = 0;
                      setPhaseIdx(0);
                      setLiveYaw(null);
                      const key = verifyPose.partial_face
                        ? "partialFace"
                        : (verifyPose.occlusion_reason &&
                            OCCLUSION_REASON_MAP[verifyPose.occlusion_reason]) ||
                          "occludedFace";
                      setStatus({ key });
                      return;
                    }
                    if (verifyPose.same_person === false) {
                      lightStartedRef.current = false;
                      framesRef.current = [];
                      phaseRef.current = 0;
                      setPhaseIdx(0);
                      setLiveYaw(null);
                      setError(tRef.current("liveness.faceChangedError"));
                      stop();
                      return;
                    }
                  } catch {
                    lightStartedRef.current = false;
                    return;
                  }
                  framesRef.current.push(finalFrame);
                  await collect(1);
                  doneRef.current = true;
                  setPhaseIdx(4);
                  const frontal = framesRef.current[0];
                  if (frontal) {
                    revokePreview();
                    const url = URL.createObjectURL(frontal);
                    previewUrlRef.current = url;
                    setPreviewUrl(url);
                  }
                  setStatus({ key: "done" });
                  stop();
                  onComplete(framesRef.current);
                })();
              }, 1500);
            }
          }
        } else if (pose.yaw >= TURN_MIN) {
          resetHold();
          setStatus({ key: "turnRightWrong" });
        } else {
          resetHold();
          setStatus({ key: "turnRightHint" });
        }
      } else if (phase === 3) {
        setStatus({ key: "lightHint" });
      }
    } catch (err) {
      resetHold();
      setStatus({
        key: "error",
        message: (err as Error)?.message || "unknown",
      });
    } finally {
      busyRef.current = false;
    }
  }, [advanceHold, resetHold, collect, grabFrame, onComplete, revokePreview, stop, canLivenessPose]);

  tickRef.current = tick;

  useEffect(() => {
    if (!running || !streamRef.current) return;
    const attach = () => {
      if (videoRef.current && streamRef.current) {
        if (videoRef.current.srcObject !== streamRef.current) {
          videoRef.current.srcObject = streamRef.current;
        }
        videoRef.current.play().catch(() => {});
      }
    };
    const id = window.requestAnimationFrame(attach);
    return () => window.cancelAnimationFrame(id);
  }, [running]);

  const start = useCallback(async () => {
    if (!canLivenessPose || startingRef.current) return;
    if (onBeforeStart && !onBeforeStart()) return;
    startingRef.current = true;
    stop();
    revokePreview();
    setError(null);
    framesRef.current = [];
    phaseRef.current = 0;
    lightStartedRef.current = false;
    doneRef.current = false;
    busyRef.current = false;
    setLiveYaw(null);
    setPhaseIdx(0);
    setStatus({ key: "opening" });
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: 640, height: 480 },
        audio: false,
      });
      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      setRunning(true);
      setTimeout(() => {
        if (!mountedRef.current) return;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);
      timerRef.current = window.setInterval(() => void tickRef.current(), POLL_MS);
      sessionTimeoutRef.current = window.setTimeout(() => {
        if (!mountedRef.current || doneRef.current) return;
        framesRef.current = [];
        phaseRef.current = 0;
        setPhaseIdx(0);
        setLiveYaw(null);
        setError(tRef.current("liveness.sessionTimeout"));
        stop();
      }, SESSION_TIMEOUT_MS);
    } catch (cameraError) {
      if (!mountedRef.current) return;
      const message =
        (cameraError as Error)?.message ??
        (cameraError as Error)?.name ??
        "unknown";
      setError(tRef.current("liveness.cameraError", { message }));
    } finally {
      startingRef.current = false;
    }
  }, [stop, revokePreview, canLivenessPose, onBeforeStart]);

  const done = phaseIdx >= PHASE_KEYS.length;
  const progressRatio = Math.min(phaseIdx / PHASE_KEYS.length, 1);
  const progressPercent = Math.round(progressRatio * 100);
  const isErrorBanner =
    status.key === "partialFace" ||
    status.key === "occludedFace" ||
    status.key === "occludedGlasses" ||
    status.key === "occludedMask" ||
    status.key === "occludedHair" ||
    status.key === "occludedEars" ||
    status.key === "occludedBlurry" ||
    status.key === "occludedMultipleFaces" ||
    status.key === "occludedTooDark" ||
    status.key === "occludedOverexposed" ||
    status.key === "occludedTooFar" ||
    status.key === "occludedTooClose" ||
    status.key === "occludedEyesClosed" ||
    status.key === "occludedSmiling";
  const isWarning =
    status.key === "noFace" ||
    status.key === "partialFace" ||
    status.key === "headNotLevel" ||
    isErrorBanner ||
    status.key === "turnLeftWrong" ||
    status.key === "turnRightWrong" ||
    status.key === "error";

  const ringColor = done
    ? "#10b981"
    : isWarning
      ? "#f59e0b"
      : "#38bdf8";

  const statusMessage =
    countdown > 0
      ? t("liveness.holdStillCountdown", { seconds: countdown })
      : status.key === "error"
        ? t("liveness.error", { message: status.message ?? "" })
        : t(`liveness.${status.key}`);

  // Map raw yaw (-35..+35) to mirrored UI gauge (-1..+1, positive = right on screen)
  const yawPercent =
    liveYaw != null
      ? Math.max(8, Math.min(92, 50 - (liveYaw / 32) * 42))
      : 50;

  return (
    <div className="space-y-4">
      {error ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {/* Idle / Ready Biometric Card */}
      {!running && !done ? (
        <div className="relative overflow-hidden rounded-2xl border border-sky-500/25 bg-gradient-to-b from-slate-950/[0.02] via-sky-500/[0.03] to-sky-500/[0.08] px-6 py-7 text-center shadow-xs">
          <div className="relative mx-auto mb-4 flex h-28 w-22 items-center justify-center">
            <div className="absolute inset-0 animate-pulse rounded-full border border-sky-500/25" />
            <div className="relative flex h-24 w-[76px] items-center justify-center rounded-full border-2 border-dashed border-sky-500/60 bg-sky-500/10 text-sky-600 shadow-inner dark:text-sky-400">
              <ScanFace className="size-9" />
            </div>
            <span className="absolute -right-1 bottom-1 flex size-6 items-center justify-center rounded-full bg-background shadow-md ring-1 ring-border">
              <ShieldCheck className="size-3.5 text-emerald-500" />
            </span>
          </div>

          <p className="text-sm font-semibold text-foreground">
            {t("liveness.singleFaceHint")}
          </p>
          <p className="mx-auto mt-1 max-w-xs text-xs text-muted-foreground">
            {t("liveness.framesHint")}
          </p>

          <div className="mx-auto mt-4 flex max-w-md flex-wrap items-center justify-center gap-2 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1 rounded-full border bg-background/80 px-2.5 py-1">
              <Sun className="size-3 text-amber-500" />
              {t("liveness.tipLighting")}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border bg-background/80 px-2.5 py-1">
              <Eye className="size-3 text-sky-500" />
              {t("liveness.tipNoMask")}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border bg-background/80 px-2.5 py-1">
              <UserCheck className="size-3 text-emerald-500" />
              {t("liveness.tipOnlyYou")}
            </span>
          </div>

          {canLivenessPose ? (
            <Button
              type="button"
              size="sm"
              className="mt-5 gap-2 rounded-xl bg-[#0069D3] px-6 py-2.5 text-white shadow-md shadow-sky-500/20 transition hover:bg-[#005bb8]"
              onClick={() => void start()}
            >
              <Camera className="size-4" />
              {t("liveness.start")}
            </Button>
          ) : null}
        </div>
      ) : null}

      {/* Active Banking-style eKYC Scanner inside a locked modal dialog */}
      <Dialog open={running}>
        <DialogContent
          className="max-w-md border-border/60 bg-background/95 p-5 backdrop-blur-md [&>button[aria-label='Close']]:hidden"
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
        >
          <DialogHeader className="sr-only">
            <DialogTitle>{t("livenessTitle")}</DialogTitle>
            <DialogDescription>{t("livenessHint")}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center gap-4">
          <div className="relative mx-auto aspect-[4/5] w-full max-w-[340px] overflow-hidden rounded-[32px] bg-slate-950 shadow-[0_24px_60px_-15px_rgba(2,6,23,0.75)] ring-1 ring-white/20">
            <video
              ref={videoRef}
              playsInline
              muted
              className="h-full w-full -scale-x-100 object-cover"
            />

            {/* Blurred + darkened surrounding overlay with crisp oval cutout */}
            <div
              className="pointer-events-none absolute inset-0 bg-slate-950/75 backdrop-blur-lg"
              style={{
                WebkitMaskImage:
                  "radial-gradient(ellipse 33.1% 37% at 50% 46.5%, transparent 98.5%, black 100%)",
                maskImage:
                  "radial-gradient(ellipse 33.1% 37% at 50% 46.5%, transparent 98.5%, black 100%)",
              }}
            />

            {/* Light check ambient screen pulse */}
            {phaseIdx === 3 ? (
              <div className="pointer-events-none absolute inset-0 animate-pulse bg-gradient-to-tr from-sky-400/25 via-amber-300/20 to-emerald-400/25" />
            ) : null}

            {/* Biometric SVG Oval Frame, Rotating Reticle, Laser Line & Progress Ring */}
            <svg
              viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <defs>
                <clipPath id="ekyc-oval-clip">
                  <ellipse cx={OVAL_CX} cy={OVAL_CY} rx={OVAL_RX} ry={OVAL_RY} />
                </clipPath>
                <linearGradient id="ekyc-scan-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={ringColor} stopOpacity="0" />
                  <stop offset="85%" stopColor={ringColor} stopOpacity="0.35" />
                  <stop offset="100%" stopColor={ringColor} stopOpacity="0.8" />
                </linearGradient>
                <filter id="ekyc-glow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="3.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Razor-sharp laser sweep inside the oval */}
              <g clipPath="url(#ekyc-oval-clip)">
                <g>
                  <rect
                    x={OVAL_CX - OVAL_RX}
                    y={OVAL_CY - OVAL_RY}
                    width={OVAL_RX * 2}
                    height="36"
                    fill="url(#ekyc-scan-grad)"
                  />
                  <line
                    x1={OVAL_CX - OVAL_RX}
                    y1={OVAL_CY - OVAL_RY + 36}
                    x2={OVAL_CX + OVAL_RX}
                    y2={OVAL_CY - OVAL_RY + 36}
                    stroke={ringColor}
                    strokeWidth="2"
                    opacity="0.9"
                  />
                  <animateTransform
                    attributeName="transform"
                    type="translate"
                    from="0 -36"
                    to={`0 ${OVAL_RY * 2}`}
                    dur="2.2s"
                    repeatCount="indefinite"
                  />
                </g>
              </g>

              {/* Outer rotating biometric tick ring */}
              <ellipse
                cx={OVAL_CX}
                cy={OVAL_CY}
                rx={OVAL_RX + 8}
                ry={OVAL_RY + 8}
                fill="none"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="2"
                strokeDasharray="2 10"
              />

              {/* Base oval guide */}
              <ellipse
                cx={OVAL_CX}
                cy={OVAL_CY}
                rx={OVAL_RX}
                ry={OVAL_RY}
                fill="none"
                stroke={isWarning ? "#f59e0b" : "rgba(255,255,255,0.65)"}
                strokeWidth="3"
                className="transition-colors duration-300"
              />
            </svg>

            {/* Top bar: Step badge + Stop button */}
            <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
              <div className="pointer-events-none flex items-center gap-1.5 rounded-full bg-slate-900/80 px-3 py-1.5 text-[11px] font-medium text-white ring-1 ring-white/15 backdrop-blur-md">
                <span className="size-2 animate-pulse rounded-full bg-sky-400" />
                <span>
                  {t("liveness.stepOf", {
                    current: Math.min(phaseIdx + 1, PHASE_KEYS.length),
                    total: PHASE_KEYS.length,
                  })}
                </span>
                <span className="text-white/40">•</span>
                <span className="text-sky-300">
                  {t(
                    `liveness.${PHASE_KEYS[Math.min(phaseIdx, PHASE_KEYS.length - 1)]}`,
                  )}
                </span>
              </div>

              <button
                type="button"
                onClick={stop}
                className="flex items-center gap-1 rounded-full bg-slate-900/80 px-2.5 py-1.5 text-[11px] font-medium text-white/80 ring-1 ring-white/15 backdrop-blur-md transition hover:bg-rose-600/85 hover:text-white"
              >
                <Square className="size-2.5 fill-current" />
                {t("liveness.stop")}
              </button>
            </div>

            {/* 3-second hold-still countdown overlay before frame capture starts */}
            {countdown > 0 ? (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="flex size-16 items-center justify-center rounded-full bg-slate-900/75 text-3xl font-bold text-white ring-2 ring-sky-400/70 backdrop-blur-md">
                  {countdown}
                </div>
              </div>
            ) : null}

            {/* Side-floating animated chevrons for Left / Right turn */}
            <div className="pointer-events-none absolute inset-x-2 top-[46%] flex -translate-y-1/2 items-center justify-between">
              {phaseIdx === 1 ? (
                <div className="flex animate-pulse items-center gap-0.5 rounded-full bg-sky-500/95 px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-lg ring-2 ring-sky-300/50">
                  <ChevronLeft className="size-4 -ml-1" />
                  <span>{t("liveness.turnLeftBadge")}</span>
                </div>
              ) : (
                <span />
              )}

              {phaseIdx === 2 ? (
                <div className="flex animate-pulse items-center gap-0.5 rounded-full bg-sky-500/95 px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-lg ring-2 ring-sky-300/50">
                  <span>{t("liveness.turnRightBadge")}</span>
                  <ChevronRight className="size-4 -mr-1" />
                </div>
              ) : (
                <span />
              )}
            </div>

            {/* Bottom glassmorphism live prompt + real-time yaw indicator */}
            <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-col items-center gap-2">
              {/* Live Head Yaw Bar */}
              <div className="flex w-36 items-center gap-1.5 rounded-full bg-slate-900/75 px-2.5 py-1 ring-1 ring-white/10 backdrop-blur-sm">
                <span className="text-[9px] font-semibold text-white/50">L</span>
                <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
                  <div className="absolute top-0 bottom-0 left-1/2 w-0.5 -translate-x-1/2 bg-white/30" />
                  <div
                    className={`absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full shadow transition-all duration-200 ${
                      liveYaw == null
                        ? "bg-amber-400"
                        : "bg-sky-400 ring-2 ring-sky-200/50"
                    }`}
                    style={{ left: `${yawPercent}%` }}
                  />
                </div>
                <span className="text-[9px] font-semibold text-white/50">R</span>
              </div>

              <div
                className={`flex w-full items-center justify-center gap-2 rounded-2xl px-3.5 py-2.5 text-center text-xs font-medium text-white shadow-xl backdrop-blur-md transition-colors ${
                  isErrorBanner
                    ? "bg-rose-600/95 ring-1 ring-rose-300/60"
                    : isWarning
                      ? "bg-amber-600/90 ring-1 ring-amber-300/50"
                      : "bg-slate-900/85 ring-1 ring-white/15"
                }`}
              >
                {isWarning ? (
                  <AlertTriangle className="size-4 shrink-0 text-amber-100" />
                ) : phaseIdx === 3 ? (
                  <Eye className="size-4 shrink-0 animate-pulse text-amber-300" />
                ) : phaseIdx === 0 ? (
                  <ScanFace className="size-4 shrink-0 text-sky-400" />
                ) : (
                  <Loader2 className="size-4 shrink-0 animate-spin text-sky-400" />
                )}
                <span>{statusMessage}</span>
              </div>
            </div>
          </div>

          {/* Connected 4-Step Biometric Timeline */}
          <div className="w-full max-w-[340px] space-y-2.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Sparkles className="size-3.5 text-sky-500" />
                {t("liveness.framesHint")}
              </span>
              <span className="font-semibold tabular-nums text-foreground">
                {progressPercent}%
              </span>
            </div>

            <div className="relative flex items-start justify-between pt-1">
              <div className="absolute top-4 right-6 left-6 h-0.5 bg-muted">
                <div
                  className="h-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-all duration-500"
                  style={{
                    width: `${(Math.min(phaseIdx, PHASE_KEYS.length - 1) / (PHASE_KEYS.length - 1)) * 100}%`,
                  }}
                />
              </div>

              {PHASE_KEYS.map((phaseKey, index) => {
                const isDone = index < phaseIdx;
                const isActive = index === phaseIdx;
                return (
                  <div
                    key={phaseKey}
                    className="relative z-10 flex w-1/4 flex-col items-center gap-1.5 text-center"
                  >
                    <div
                      className={`flex size-6 items-center justify-center rounded-full border text-[11px] font-semibold transition-all ${
                        isDone
                          ? "border-emerald-500 bg-emerald-500 text-white shadow-sm shadow-emerald-500/30"
                          : isActive
                            ? "border-sky-500 bg-sky-500 text-white ring-4 ring-sky-500/20"
                            : "border-border bg-background text-muted-foreground"
                      }`}
                    >
                      {isDone ? <Check className="size-3.5" /> : index + 1}
                    </div>
                    <span
                      className={`text-[10px] leading-tight ${
                        isDone
                          ? "font-medium text-emerald-700 dark:text-emerald-300"
                          : isActive
                            ? "font-semibold text-foreground"
                            : "text-muted-foreground"
                      }`}
                    >
                      {t(`liveness.${phaseKey}`)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Completed Card */}
      {!running && done ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-900 dark:text-emerald-100">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="size-5" />
            </div>
            <div className="space-y-0.5">
              <p className="font-semibold">{t("liveness.capturedReady")}</p>
              <p className="text-xs text-emerald-800/80 dark:text-emerald-200/80">
                {t("liveness.singleFaceHint")}
              </p>
            </div>
          </div>
          {canLivenessPose ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5 border-emerald-500/40 bg-background/80 text-xs hover:bg-background"
              onClick={() => void start()}
            >
              <RotateCcw className="size-3.5" />
              {t("liveness.retake")}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
