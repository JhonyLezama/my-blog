"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

interface AudioPlayerProps {
  src: string;
  title?: string | null;
  className?: string;
}

function formatTime(seconds: number): string {
  if (isNaN(seconds)) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
}

export function AudioPlayer({ src, title, className = "" }: AudioPlayerProps) {
  const t = useTranslations("post");
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);

  const speeds = [1, 1.25, 1.5, 2];

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);

    const syncDuration = () => {
      const a = audioRef.current;
      if (!a) return;
      const d = a.duration;
      if (Number.isFinite(d) && d > 0) {
        setDuration(d);
        return;
      }
      // Algunos audios (VBR/streaming) reportan Infinity hasta tener seekable.
      try {
        if (a.seekable && a.seekable.length > 0) {
          const end = a.seekable.end(a.seekable.length - 1);
          if (Number.isFinite(end) && end > 0) setDuration(end);
        }
      } catch {
        // ignore
      }
    };

    const updateTime = () => {
      const a = audioRef.current;
      if (!a) return;
      setCurrentTime(a.currentTime);
      // Fallback: algunos navegadores resuelven la duración tarde.
      syncDuration();
    };
    const onEnded = () => setIsPlaying(false);

    audio.addEventListener("timeupdate", updateTime);
    audio.addEventListener("loadedmetadata", syncDuration);
    audio.addEventListener("durationchange", syncDuration);
    audio.addEventListener("loadeddata", syncDuration);
    audio.addEventListener("ended", onEnded);

    // Si el navegador ya tiene metadata cargada.
    syncDuration();

    return () => {
      audio.removeEventListener("timeupdate", updateTime);
      audio.removeEventListener("loadedmetadata", syncDuration);
      audio.removeEventListener("durationchange", syncDuration);
      audio.removeEventListener("loadeddata", syncDuration);
      audio.removeEventListener("ended", onEnded);
    };
  }, [src]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const audio = audioRef.current;
    if (!audio) return;
    const time = Number(e.target.value);
    if (!Number.isFinite(time)) return;
    audio.currentTime = time;
    setCurrentTime(time);
  };

  const cycleSpeed = () => {
    const audio = audioRef.current;
    if (!audio) return;
    const currentIndex = speeds.indexOf(playbackRate);
    const nextSpeed = speeds[(currentIndex + 1) % speeds.length];
    audio.playbackRate = nextSpeed;
    setPlaybackRate(nextSpeed);
  };

  return (
    <div
      className={`my-6 rounded-2xl border border-line bg-surface/70 p-4 sm:p-5 shadow-sm transition-all ${className}`}
    >
      <audio ref={audioRef} src={src} preload="metadata" />

      <div className="flex flex-col gap-3">
        {/* Encabezado del reproductor */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-olive/10 text-olive">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
              </svg>
            </span>
            <span className="font-ui text-xs font-semibold uppercase tracking-wider text-ink/90">
              {title || t("listenArticle")}
            </span>
          </div>

          <button
            type="button"
            onClick={cycleSpeed}
            className="rounded-full border border-line px-2.5 py-0.5 font-ui text-[11px] font-medium text-muted hover:border-olive hover:text-ink transition-colors"
            title="Velocidad de reproducción"
          >
            {playbackRate}x
          </button>
        </div>

        {/* Controles de reproducción y barra de progreso */}
        <div className="flex items-center gap-3">
          {/* Botón Play / Pause */}
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? "Pausar" : "Reproducir"}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-olive text-white shadow-sm hover:opacity-90 active:scale-95 transition-all"
          >
            {isPlaying ? (
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="4" width="4" height="16" rx="1" />
                <rect x="14" y="4" width="4" height="16" rx="1" />
              </svg>
            ) : (
              <svg className="h-5 w-5 translate-x-0.5" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
            )}
          </button>

          {/* Barra de progreso interactiva */}
          <div className="flex flex-1 flex-col gap-1">
            <input
              type="range"
              min={0}
              max={duration > 0 ? duration : 0}
              step={0.1}
              value={Math.min(currentTime, duration > 0 ? duration : currentTime)}
              onChange={handleSeek}
              disabled={duration <= 0}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-line accent-olive outline-none disabled:cursor-default disabled:opacity-60"
            />
            <div className="flex justify-between font-ui text-[11px] text-muted">
              <span>{formatTime(currentTime)}</span>
              <span>{duration > 0 ? formatTime(duration) : "--:--"}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
