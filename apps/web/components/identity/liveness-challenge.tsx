"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { accountProfileApi } from "@/apiRequests/account-profile";
import { useActionPermission } from "@/hooks/use-action-permission";
import { Button } from "@repo/ui/components/shadcn/button";
import { Loader2 } from "lucide-react";

const STRAIGHT_MAX = 12;
const TURN_MIN = 18;
const POLL_MS = 550;

const PHASE_KEYS = ["phaseStraight", "phaseLeft", "phaseRight", "phaseLight"] as const;

type StatusKey =
  | "opening"
  | "noFace"
  | "straightHint"
  | "turnLeftHint"
  | "turnRightHint"
  | "turnLeftWrong"
  | "turnRightWrong"
  | "lightHint"
  | "done"
  | "error";

export function LivenessChallenge({
  onComplete,
}: {
  onComplete: (frames: File[]) => void;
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
  const phaseRef = useRef(0);
  const dirRef = useRef(0);
  const lightStartedRef = useRef(false);
  const framesRef = useRef<File[]>([]);
  const busyRef = useRef(false);
  const doneRef = useRef(false);
  const mountedRef = useRef(true);
  const startingRef = useRef(false);
  const tRef = useRef(t);
  tRef.current = t;

  const [running, setRunning] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [status, setStatus] = useState<{ key: StatusKey; message?: string }>({
    key: "opening",
  });
  const [error, setError] = useState<string | null>(null);

  const stop = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setRunning(false);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stop();
    };
  }, [stop]);

  const grabFrame = useCallback((): Promise<File | null> => {
    return new Promise((resolve) => {
      const video = videoRef.current;
      if (!video || !video.videoWidth) return resolve(null);
      const canvas = document.createElement("canvas");
      canvas.width = 320;
      canvas.height = 240;
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(null);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (!blob) return resolve(null);
          const name = `liveness_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.jpg`;
          resolve(new File([blob], name, { type: "image/jpeg" }));
        },
        "image/jpeg",
        0.7,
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
      const response = await accountProfileApi.livenessPose(frame);
      const pose = response.data;
      if (!pose.face_found || pose.yaw == null) {
        setStatus({ key: "noFace" });
        return;
      }
      const phase = phaseRef.current;

      if (phase === 0) {
        if (Math.abs(pose.yaw) <= STRAIGHT_MAX) {
          await collect(2);
          phaseRef.current = 1;
          setPhaseIdx(1);
          setStatus({ key: "turnLeftHint" });
        } else {
          setStatus({ key: "straightHint" });
        }
      } else if (phase === 1) {
        // Convention: yaw > 0  => user turned head to their own LEFT.
        // So phase 1 explicitly requires a LEFT turn; turning RIGHT is rejected.
        if (pose.yaw >= TURN_MIN) {
          await collect(2);
          phaseRef.current = 2;
          setPhaseIdx(2);
          setStatus({ key: "turnRightHint" });
        } else if (pose.yaw <= -TURN_MIN) {
          setStatus({ key: "turnLeftWrong" });
        } else {
          setStatus({ key: "turnLeftHint" });
        }
      } else if (phase === 2) {
        // Phase 2 explicitly requires a RIGHT turn; turning LEFT is rejected.
        if (pose.yaw <= -TURN_MIN) {
          await collect(2);
          phaseRef.current = 3;
          setPhaseIdx(3);
          setStatus({ key: "lightHint" });
          if (!lightStartedRef.current) {
            lightStartedRef.current = true;
            window.setTimeout(() => {
              void (async () => {
                await collect(2);
                doneRef.current = true;
                setPhaseIdx(4);
                setStatus({ key: "done" });
                stop();
                onComplete(framesRef.current);
              })();
            }, 1500);
          }
        } else if (pose.yaw >= TURN_MIN) {
          setStatus({ key: "turnRightWrong" });
        } else {
          setStatus({ key: "turnRightHint" });
        }
      } else if (phase === 3) {
        setStatus({ key: "lightHint" });
      }
    } catch (error) {
      setStatus({
        key: "error",
        message: (error as Error)?.message || "unknown",
      });
    } finally {
      busyRef.current = false;
    }
  }, [collect, grabFrame, onComplete, stop, canLivenessPose]);

  const start = useCallback(async () => {
    if (!canLivenessPose || startingRef.current) return;
    startingRef.current = true;
    stop();
    setError(null);
    framesRef.current = [];
    phaseRef.current = 0;
    dirRef.current = 0;
    lightStartedRef.current = false;
    doneRef.current = false;
    busyRef.current = false;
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
      timerRef.current = window.setInterval(() => void tick(), POLL_MS);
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
  }, [tick, stop, canLivenessPose]);

  const done = phaseIdx >= PHASE_KEYS.length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {!running && !done && canLivenessPose ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void start()}
          >
            {t("liveness.start")}
          </Button>
        ) : null}
        {running ? (
          <Button type="button" variant="outline" size="sm" onClick={stop}>
            {t("liveness.stop")}
          </Button>
        ) : null}
        {done && canLivenessPose ? (
          <Button type="button" variant="outline" size="sm" onClick={() => void start()}>
            {t("liveness.retake")}
          </Button>
        ) : null}
      </div>

      {error ? (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex flex-col items-center gap-4">
        <div className={running ? "relative block" : "hidden"}>
          <video
            ref={videoRef}
            playsInline
            muted
            className="max-w-[320px] -scale-x-100 rounded-full border-4 border-primary object-cover"
            style={{ width: 320, height: 240 }}
          />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-44 w-44 rounded-full border-4 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
          </div>
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="text-6xl text-white/80">
              {phaseIdx === 0 ? "⊙" : phaseIdx === 1 ? "←" : phaseIdx === 2 ? "→" : "✓"}
            </div>
          </div>
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-xs text-white">
            {status.key === "error"
              ? t("liveness.error", { message: status.message ?? "" })
              : t(`liveness.${status.key}`)}
          </div>
          {phaseIdx === 3 ? (
            <div className="pointer-events-none absolute inset-0 animate-pulse bg-gradient-to-r from-red-500/30 via-yellow-400/30 to-blue-500/30" />
          ) : null}
        </div>
        {running || done ? (
          <div className="min-w-[200px] space-y-2">
            <ol className="ml-5 list-decimal space-y-1 text-sm">
              {PHASE_KEYS.map((phaseKey, index) => (
                <li
                  key={phaseKey}
                  className={
                    index === phaseIdx
                      ? "font-semibold text-foreground"
                      : index > phaseIdx
                        ? "text-muted-foreground opacity-60"
                        : "text-foreground"
                  }
                >
                  {t(`liveness.${phaseKey}`)}
                  {index < phaseIdx ? " ✓" : ""}
                </li>
              ))}
            </ol>
            <p className="text-xs text-muted-foreground">
              {status.key === "error"
                ? t("liveness.error", { message: status.message ?? "" })
                : t(`liveness.${status.key}`)}
            </p>
          </div>
        ) : null}
      </div>

      {running ? (
        <div className="w-full max-w-[320px] space-y-2">
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full bg-primary transition-all"
              style={{ width: `${(phaseIdx / (PHASE_KEYS.length - 1 || 1)) * 100}%` }}
            />
          </div>
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="size-3 animate-spin" />
            {t("liveness.framesHint")}
          </p>
        </div>
      ) : null}
    </div>
  );
}