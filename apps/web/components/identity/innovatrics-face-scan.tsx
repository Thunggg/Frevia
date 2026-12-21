"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export function InnovatricsFaceScan({
  onComplete,
}: {
  onComplete: (file: File) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [started, setStarted] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleComplete = useCallback(
    (result: { image: Blob }) => {
      const file = new File([result.image], `face_scan_${Date.now()}.jpg`, {
        type: "image/jpeg",
      });
      onComplete(file);
    },
    [onComplete],
  );

  useEffect(() => {
    if (!started) return;
    let cancelled = false;
    (async () => {
      try {
        await import("@innovatrics/dot-face-auto-capture");
        await import("@innovatrics/dot-auto-capture-ui/face");
        if (cancelled || !containerRef.current) return;

        const origin = window.location.origin;
        const wrapper = document.createElement("div");
        wrapper.style.position = "relative";
        wrapper.style.overflow = "hidden";
        wrapper.style.width = "100%";

        const face = document.createElement("x-dot-face-auto-capture");
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (face as any).configuration = {
          assetsDirectoryPath: `${origin}/innovatrics/dot-face-auto-capture`,
          camera: { facingMode: "user" },
          onComplete: (result: { image: Blob }) => handleComplete(result),
          onError: (e: Error) => setError(e?.message ?? "unknown"),
        };

        const ui = document.createElement("x-dot-face-auto-capture-ui");
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (ui as any).configuration = {
          showCameraButtons: true,
        };

        wrapper.appendChild(face);
        wrapper.appendChild(ui);
        containerRef.current.appendChild(wrapper);
        setReady(true);
      } catch (e) {
        if (!cancelled) setError((e as Error)?.message ?? "unknown");
      }
    })();
    return () => {
      cancelled = true;
      if (containerRef.current) containerRef.current.innerHTML = "";
    };
  }, [started, handleComplete]);

  return (
    <div className="space-y-2">
      {!started ? (
        <button
          type="button"
          className="rounded-md border px-3 py-2 text-sm"
          onClick={() => setStarted(true)}
        >
          Start face scan
        </button>
      ) : null}
      <div ref={containerRef} className="min-h-[240px] w-full" />
      {started && !ready && !error ? (
        <p className="text-xs text-muted-foreground">Loading face scanner...</p>
      ) : null}
      {error ? (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}