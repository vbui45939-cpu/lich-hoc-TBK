import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';

export type TransitionViewKey =
  | 'timetable'
  | 'attendance'
  | 'classes'
  | 'study-blocks'
  | 'invoices'
  | 'reports'
  | 'read-only';

interface PageTransitionLayerProps {
  /** Logical key identifying the current view/section/role */
  viewKey: string;
  /** Optional slide direction for week/month horizontal navigation */
  slideDirection?: 'none' | 'prev' | 'next';
  /** Skip animation when reduced motion or compact mode is requested */
  disableMotion?: boolean;
  className?: string;
  children: ReactNode;
}

const STAR_STICKERS = ['⭐', '🌟', '✨', '💫', '🌠'];
const DEFAULT_RAIN_STICKERS = ['⭐', '🌟', '✨', '📚', '🌸', '✏️', '🎓', '💫', '🧭', '🫧'];

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Safely runs a UI state update inside `document.startViewTransition` when supported,
 * otherwise executes the update immediately. Prevents double-entering animations during VT.
 */
export function runWithViewTransition(update: () => void): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    update();
    return;
  }
  const docWithVT = document as Document & {
    startViewTransition?: (cb: () => void) => { finished: Promise<void> };
  };

  if (!prefersReducedMotion() && typeof docWithVT.startViewTransition === 'function') {
    try {
      const rootEl = document.documentElement;
      rootEl.classList.add('tn-vt-active');
      const vt = docWithVT.startViewTransition(update);
      if (vt && vt.finished && typeof vt.finished.finally === 'function') {
        void vt.finished.finally(() => {
          rootEl.classList.remove('tn-vt-active');
        });
      } else {
        window.setTimeout(() => rootEl.classList.remove('tn-vt-active'), 420);
      }
      return;
    } catch {
      document.documentElement.classList.remove('tn-vt-active');
    }
  }
  update();
}

export function PageTransitionLayer({
  viewKey,
  slideDirection = 'none',
  disableMotion = false,
  className = '',
  children,
}: PageTransitionLayerProps) {
  const animClass = disableMotion
    ? ''
    : slideDirection === 'prev'
    ? 'tn-slide-prev'
    : slideDirection === 'next'
    ? 'tn-slide-next'
    : 'tn-view-enter';

  return (
    <div key={viewKey} className={`${animClass} ${className}`.trim()}>
      {children}
    </div>
  );
}

interface StickerRainOverlayProps {
  /** Incrementing key triggers a fresh multi-layer rain shower across the viewport */
  burstKey: number;
  /** Theme-matched stickers (mixed generously with stars) */
  stickers?: string[];
}

interface RainDrop {
  id: string;
  kind: 'sticker' | 'star' | 'streak';
  emoji?: string;
  leftPercent: number;
  sizePx: number;
  heightPx?: number;
  durationMs: number;
  delayMs: number;
  driftX: number;
  tiltStart: number;
  tiltEnd: number;
  peakOpacity: number;
}

/**
 * Multi-layer diagonal rain shower (rain streaks + twinkling stars + 5-6x giant stickers)
 * that stays GPU-composited at 60fps across page transitions.
 */
export function StickerRainOverlay({ burstKey, stickers }: StickerRainOverlayProps) {
  const [visibleBurst, setVisibleBurst] = useState<number>(0);

  useEffect(() => {
    if (burstKey <= 0 || prefersReducedMotion()) return;
    setVisibleBurst(burstKey);
    const timer = window.setTimeout(() => {
      setVisibleBurst((prev) => (prev === burstKey ? 0 : prev));
    }, 2100);
    return () => window.clearTimeout(timer);
  }, [burstKey]);

  const pool = useMemo(() => {
    const clean = (stickers ?? []).filter((s) => typeof s === 'string' && s.trim().length > 0);
    if (clean.length === 0) return DEFAULT_RAIN_STICKERS;
    const merged: string[] = [];
    const maxLen = Math.max(clean.length, STAR_STICKERS.length);
    for (let i = 0; i < maxLen; i++) {
      if (i < clean.length) merged.push(clean[i]);
      merged.push(STAR_STICKERS[i % STAR_STICKERS.length]);
    }
    return merged;
  }, [stickers]);

  const drops = useMemo<RainDrop[]>(() => {
    if (visibleBurst <= 0) return [];
    const out: RainDrop[] = [];

    // 1. Sleek diagonal rain streaks (creates authentic rain momentum)
    const streakCount = 28;
    for (let k = 0; k < streakCount; k++) {
      const seed = (visibleBurst * 41 + k * 19) % 103;
      const leftPercent = Math.min(104, Math.max(-2, (k * (102 / streakCount) + (seed % 6))));
      const heightPx = 64 + (seed % 52);
      const durationMs = 560 + ((seed * 11 + k * 23) % 280);
      const delayMs = ((k * 31 + seed * 7) % 620);
      out.push({
        id: `streak-${visibleBurst}-${k}`,
        kind: 'streak',
        leftPercent,
        sizePx: 2,
        heightPx,
        durationMs,
        delayMs,
        driftX: -(95 + (seed % 30)),
        tiltStart: 7,
        tiltEnd: 7,
        peakOpacity: 0.42 + (seed % 25) / 100,
      });
    }

    // 2. Twinkling star rain drops across multiple waves
    const starCount = 24;
    for (let j = 0; j < starCount; j++) {
      const seed = (visibleBurst * 53 + j * 29) % 97;
      const emoji = STAR_STICKERS[(j + visibleBurst) % STAR_STICKERS.length];
      const leftPercent = Math.min(98, Math.max(0, (j * (98 / starCount) + (seed % 8))));
      const sizePx = 56 + ((seed + j * 5) % 54);
      const durationMs = 880 + ((seed * 13 + j * 37) % 380);
      const delayMs = (j * 33 + seed * 5) % 640;
      out.push({
        id: `star-${visibleBurst}-${j}`,
        kind: 'star',
        emoji,
        leftPercent,
        sizePx,
        durationMs,
        delayMs,
        driftX: -(80 + (seed % 35)),
        tiltStart: 0,
        tiltEnd: 90,
        peakOpacity: 0.94,
      });
    }

    // 3. Giant 5–6x stickers & hero stars falling in steady diagonal rain waves
    const stickerCount = 20;
    for (let i = 0; i < stickerCount; i++) {
      const seed = (visibleBurst * 37 + i * 23) % 101;
      const emoji = pool[(i + visibleBurst) % pool.length];
      const leftPercent = Math.min(92, Math.max(-4, (i * (94 / stickerCount) + (seed % 8)) - 2));
      const sizePx = 114 + ((seed + i * 9) % 62); // 114px–175px (~5-6x larger)
      const durationMs = 960 + ((seed * 15 + i * 31) % 360);
      const delayMs = (i * 38 + seed * 4) % 580;
      out.push({
        id: `s-${visibleBurst}-${i}`,
        kind: 'sticker',
        emoji,
        leftPercent,
        sizePx,
        durationMs,
        delayMs,
        driftX: -(90 + (seed % 40)),
        tiltStart: -10 + (seed % 8),
        tiltEnd: 4 + (seed % 10),
        peakOpacity: 0.88,
      });
    }

    return out;
  }, [visibleBurst, pool]);

  if (visibleBurst <= 0 || drops.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      style={{ viewTransitionName: 'tn-sticker-rain' } as CSSProperties}
      className="fixed inset-0 pointer-events-none z-[80] overflow-hidden no-print"
    >
      {drops.map((d) => {
        if (d.kind === 'streak') {
          return (
            <span
              key={d.id}
              className="tn-rain-streak"
              style={
                {
                  left: `${d.leftPercent}%`,
                  height: `${d.heightPx}px`,
                  '--sticker-dur': `${d.durationMs}ms`,
                  '--sticker-delay': `${d.delayMs}ms`,
                  '--rain-drift-x': `${d.driftX}px`,
                  '--streak-opacity': d.peakOpacity,
                } as CSSProperties
              }
            />
          );
        }

        return (
          <span
            key={d.id}
            className={d.kind === 'star' ? 'tn-star-drop' : 'tn-sticker-drop'}
            style={
              {
                left: `${d.leftPercent}%`,
                fontSize: `${d.sizePx}px`,
                lineHeight: 1,
                '--sticker-dur': `${d.durationMs}ms`,
                '--sticker-delay': `${d.delayMs}ms`,
                '--rain-drift-x': `${d.driftX}px`,
                '--rain-tilt': `${d.tiltStart}deg`,
                '--rain-tilt-end': `${d.tiltEnd}deg`,
                '--sticker-peak-opacity': d.peakOpacity,
              } as CSSProperties
            }
          >
            {d.emoji}
          </span>
        );
      })}
    </div>
  );
}
