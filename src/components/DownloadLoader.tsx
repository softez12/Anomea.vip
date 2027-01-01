"use client";

import { useEffect, useRef, useState } from "react";

type Phase = "idle" | "loading" | "done" | "error";

interface Props {
  /** Starts the download; resolves with a Blob. Throws on failure. */
  onDownload: (onProgress: (ratio: number | null) => void) => Promise<Blob>;
  filename: string;
  disabled?: boolean;
  onLocked?: () => void;
  locked?: boolean;
}

/**
 * Download button that shows a live loader: a sand fill that follows the
 * real byte progress (or a shimmer when the size is unknown), then a check.
 */
export default function DownloadLoader({ onDownload, filename, disabled, locked, onLocked }: Props) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [ratio, setRatio] = useState<number | null>(null);
  const [error, setError] = useState("");
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (resetTimer.current) clearTimeout(resetTimer.current);
  }, []);

  const start = async () => {
    if (locked) {
      onLocked?.();
      return;
    }
    if (phase === "loading" || disabled) return;
    if (resetTimer.current) clearTimeout(resetTimer.current);
    setError("");
    setPhase("loading");
    setRatio(0);
    try {
      const blob = await onDownload((r) => setRatio(r));
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setRatio(1);
      setPhase("done");
      resetTimer.current = setTimeout(() => setPhase("idle"), 2600);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось скачать файл");
      setPhase("error");
      resetTimer.current = setTimeout(() => setPhase("idle"), 3200);
    }
  };

  const pct = ratio === null ? null : Math.round(ratio * 100);
  const label =
    phase === "loading"
      ? pct === null
        ? "Загрузка…"
        : `Загрузка ${pct}%`
      : phase === "done"
        ? "Готово"
        : phase === "error"
          ? "Повторить"
          : locked
            ? "Недоступно"
            : "Скачать";

  return (
    <div className="mx-auto flex w-full max-w-xs flex-col items-center gap-3">
      <button
        type="button"
        onClick={start}
        disabled={disabled || phase === "loading"}
        aria-busy={phase === "loading"}
        className={`dl-btn relative isolate w-full overflow-hidden rounded-full py-3.5 text-xs uppercase tracking-[0.2em] ${
          locked ? "btn-locked" : "btn-primary"
        } ${phase === "done" ? "dl-done" : ""} ${phase === "error" ? "dl-error" : ""}`}
      >
        {/* progress fill */}
        {phase === "loading" && (
          <span
            aria-hidden
            className={`dl-fill ${pct === null ? "dl-indeterminate" : ""}`}
            style={pct === null ? undefined : { width: `${pct}%` }}
          />
        )}
        {phase === "done" && <span aria-hidden className="dl-burst" />}
        <span className="relative z-10 inline-flex items-center justify-center gap-2.5">
          {phase === "loading" && <span className="dl-spinner" aria-hidden />}
          {phase === "done" && (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path className="dl-check" d="M5 12.5l4.2 4.2L19 7" />
            </svg>
          )}
          {phase === "idle" && !locked && (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className="dl-arrow">
              <path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 20h14" />
            </svg>
          )}
          <span key={label} className="dl-label">{label}</span>
        </span>
      </button>
      {phase === "error" && error && <p className="text-xs text-[#e9a4af]">{error}</p>}
    </div>
  );
}
