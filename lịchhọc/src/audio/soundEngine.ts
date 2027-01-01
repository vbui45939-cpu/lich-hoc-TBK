import type {
  BuiltInSoundId,
  NotificationSettings,
  QuietHoursConfig,
  ScheduleCategory,
} from '../types/schedule';

export const MAX_AUDIO_ASSET_BYTES = 2 * 1024 * 1024; // 2 MB limit
export const MAX_RECORDING_SECONDS = 5;
export const REMINDER_MINUTE_OPTIONS = [0, 5, 15, 30, 60] as const;

export interface BuiltInSoundOption {
  id: BuiltInSoundId;
  label: string;
  description: string;
}

export const BUILT_IN_SOUNDS: BuiltInSoundOption[] = [
  {
    id: 'library-bell',
    label: 'Chuông thư viện',
    description: 'Tiếng chuông bàn trong trẻo, ngân nhẹ',
  },
  {
    id: 'pastel-chime',
    label: 'Chuông gió pastel',
    description: 'Hợp âm dịu êm, dễ chịu',
  },
  {
    id: 'focus-pulse',
    label: 'Nhịp tập trung',
    description: 'Tín hiệu ngắn gọn, hiện đại',
  },
  {
    id: 'soft-marimba',
    label: 'Gỗ marimba êm',
    description: 'Âm gỗ ấm áp, vui tươi',
  },
];

export const BUILT_IN_SOUND_IDS = new Set<string>(BUILT_IN_SOUNDS.map((s) => s.id));

export const DEFAULT_QUIET_HOURS: QuietHoursConfig = {
  enabled: false,
  start: '22:00',
  end: '06:00',
};

export const DEFAULT_SOUND_BY_CATEGORY: Record<ScheduleCategory, string> = {
  official: 'library-bell',
  extra: 'pastel-chime',
  self_study: 'soft-marimba',
};

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: true,
  muted: false,
  volume: 70,
  defaultReminders: [15],
  soundByCategory: { ...DEFAULT_SOUND_BY_CATEGORY },
  quietHours: { ...DEFAULT_QUIET_HOURS },
};

export function clampVolume(volume: number): number {
  if (!Number.isFinite(volume)) return 70;
  return Math.max(0, Math.min(100, Math.round(volume)));
}

export function isValidHHMM(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function normalizeReminderMinutes(list: unknown, fallback: number[] = [15]): number[] {
  if (!Array.isArray(list)) return [...fallback];
  const valid = new Set<number>();
  for (const item of list) {
    const num = typeof item === 'number' ? Math.round(item) : NaN;
    if (Number.isFinite(num) && num >= 0 && num <= 24 * 60) {
      valid.add(num);
    }
  }
  return Array.from(valid).sort((a, b) => a - b);
}

export function normalizeNotificationSettings(raw: unknown): NotificationSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ...DEFAULT_NOTIFICATION_SETTINGS,
      defaultReminders: [...DEFAULT_NOTIFICATION_SETTINGS.defaultReminders],
      soundByCategory: { ...DEFAULT_SOUND_BY_CATEGORY },
      quietHours: { ...DEFAULT_QUIET_HOURS },
    };
  }
  const obj = raw as Record<string, unknown>;
  const rawSounds =
    obj.soundByCategory && typeof obj.soundByCategory === 'object' && !Array.isArray(obj.soundByCategory)
      ? (obj.soundByCategory as Record<string, unknown>)
      : {};
  const rawQuiet =
    obj.quietHours && typeof obj.quietHours === 'object' && !Array.isArray(obj.quietHours)
      ? (obj.quietHours as Record<string, unknown>)
      : {};

  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : DEFAULT_NOTIFICATION_SETTINGS.enabled,
    muted: typeof obj.muted === 'boolean' ? obj.muted : DEFAULT_NOTIFICATION_SETTINGS.muted,
    volume: typeof obj.volume === 'number' ? clampVolume(obj.volume) : DEFAULT_NOTIFICATION_SETTINGS.volume,
    defaultReminders: Array.isArray(obj.defaultReminders)
      ? normalizeReminderMinutes(obj.defaultReminders, [])
      : [...DEFAULT_NOTIFICATION_SETTINGS.defaultReminders],
    soundByCategory: {
      official:
        typeof rawSounds.official === 'string' && rawSounds.official.trim()
          ? rawSounds.official
          : DEFAULT_SOUND_BY_CATEGORY.official,
      extra:
        typeof rawSounds.extra === 'string' && rawSounds.extra.trim()
          ? rawSounds.extra
          : DEFAULT_SOUND_BY_CATEGORY.extra,
      self_study:
        typeof rawSounds.self_study === 'string' && rawSounds.self_study.trim()
          ? rawSounds.self_study
          : DEFAULT_SOUND_BY_CATEGORY.self_study,
    },
    quietHours: {
      enabled: typeof rawQuiet.enabled === 'boolean' ? rawQuiet.enabled : DEFAULT_QUIET_HOURS.enabled,
      start: isValidHHMM(rawQuiet.start) ? rawQuiet.start : DEFAULT_QUIET_HOURS.start,
      end: isValidHHMM(rawQuiet.end) ? rawQuiet.end : DEFAULT_QUIET_HOURS.end,
    },
  };
}

export function formatReminderLabel(minutes: number): string {
  if (minutes === 0) return 'Đúng giờ';
  if (minutes < 60) return `Trước ${minutes} phút`;
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem === 0 ? `Trước ${hours} giờ` : `Trước ${hours}g${rem}p`;
}

export function getBuiltInSoundLabel(soundId: string): string {
  return BUILT_IN_SOUNDS.find((s) => s.id === soundId)?.label ?? soundId;
}

export function isSafeAudioDataUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  return /^data:audio\/[a-z0-9.+-]+(?:;[a-z0-9=.-]+)*;base64,[A-Za-z0-9+/=]+$/i.test(value.trim());
}

export function audioDataUrlToBlob(dataUrl: string): Blob | null {
  if (!isSafeAudioDataUrl(dataUrl)) return null;
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const header = dataUrl.slice(0, commaIdx);
    const base64 = dataUrl.slice(commaIdx + 1);
    const mimeMatch = header.match(/^data:(audio\/[a-z0-9.+-]+)/i);
    if (!mimeMatch) return null;
    const mime = mimeMatch[1].toLowerCase();
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

// --- Web Audio API Context & Autoplay Unlock ---
let sharedAudioCtx: AudioContext | null = null;
let unlockInstalled = false;
let activeNodes: Array<{ stop: () => void }> = [];
let activeHtmlAudio: HTMLAudioElement | null = null;
let activeHtmlAudioUrl: string | null = null;
let activeCleanupTimer: number | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function installAudioUnlockListener(): () => void {
  if (typeof window === 'undefined' || unlockInstalled) {
    return () => {};
  }
  unlockInstalled = true;

  const unlock = () => {
    try {
      const ctx = getAudioContext();
      if (ctx && ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      if (ctx && ctx.state === 'running') {
        // Play a tiny silent buffer once to guarantee unlock across Safari/iOS
        const buffer = ctx.createBuffer(1, 1, 22050);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.start(0);
        cleanup();
      }
    } catch {
      // Ignore unlock errors
    }
  };

  const cleanup = () => {
    window.removeEventListener('pointerdown', unlock, true);
    window.removeEventListener('keydown', unlock, true);
    unlockInstalled = false;
  };

  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);
  return cleanup;
}

export function stopAllSounds(): void {
  for (const node of activeNodes) {
    try {
      node.stop();
    } catch {
      // Already stopped
    }
  }
  activeNodes = [];

  if (activeCleanupTimer !== null) {
    window.clearTimeout(activeCleanupTimer);
    activeCleanupTimer = null;
  }

  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.pause();
      activeHtmlAudio.src = '';
    } catch {
      // Ignore
    }
    activeHtmlAudio = null;
  }

  if (activeHtmlAudioUrl) {
    try {
      URL.revokeObjectURL(activeHtmlAudioUrl);
    } catch {
      // Ignore
    }
    activeHtmlAudioUrl = null;
  }
}

function scheduleTone(
  ctx: AudioContext,
  master: GainNode,
  opts: {
    type: OscillatorType;
    freq: number;
    endFreq?: number;
    startOffset: number;
    duration: number;
    peakGain: number;
    attack?: number;
  }
): void {
  const now = ctx.currentTime + opts.startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = opts.type;
  osc.frequency.setValueAtTime(opts.freq, now);
  if (opts.endFreq) {
    osc.frequency.exponentialRampToValueAtTime(opts.endFreq, now + opts.duration);
  }

  const attack = opts.attack ?? 0.012;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(opts.peakGain, now + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

  osc.connect(gain);
  gain.connect(master);
  osc.start(now);
  osc.stop(now + opts.duration + 0.04);

  activeNodes.push({
    stop: () => {
      try {
        osc.stop();
        osc.disconnect();
        gain.disconnect();
      } catch {
        // Ignore
      }
    },
  });
}

function playBuiltInSynth(soundId: BuiltInSoundId, volumePercent: number): boolean {
  const ctx = getAudioContext();
  if (!ctx) return false;

  stopAllSounds();

  const master = ctx.createGain();
  const level = Math.max(0.001, (clampVolume(volumePercent) / 100) * 0.55);
  master.gain.setValueAtTime(level, ctx.currentTime);
  master.connect(ctx.destination);

  switch (soundId) {
    case 'library-bell':
      // Crisp harmonic desk bell
      scheduleTone(ctx, master, {
        type: 'sine',
        freq: 1046.5,
        startOffset: 0,
        duration: 1.3,
        peakGain: 0.75,
        attack: 0.006,
      });
      scheduleTone(ctx, master, {
        type: 'sine',
        freq: 2093,
        startOffset: 0,
        duration: 0.85,
        peakGain: 0.25,
        attack: 0.006,
      });
      scheduleTone(ctx, master, {
        type: 'triangle',
        freq: 3135.96,
        startOffset: 0,
        duration: 0.45,
        peakGain: 0.12,
        attack: 0.004,
      });
      break;

    case 'pastel-chime':
      // Soft ascending major 7th wind-chime arpeggio
      [523.25, 659.25, 783.99, 987.77].forEach((freq, idx) => {
        scheduleTone(ctx, master, {
          type: 'sine',
          freq,
          startOffset: idx * 0.11,
          duration: 0.95,
          peakGain: 0.34 - idx * 0.04,
          attack: 0.015,
        });
      });
      break;

    case 'focus-pulse':
      // Clean double pulse beep
      scheduleTone(ctx, master, {
        type: 'triangle',
        freq: 740,
        endFreq: 784,
        startOffset: 0,
        duration: 0.16,
        peakGain: 0.48,
        attack: 0.01,
      });
      scheduleTone(ctx, master, {
        type: 'triangle',
        freq: 987.77,
        endFreq: 1046.5,
        startOffset: 0.2,
        duration: 0.28,
        peakGain: 0.55,
        attack: 0.01,
      });
      break;

    case 'soft-marimba':
      // Warm wooden marimba melody (C5 - E5 - G5)
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        scheduleTone(ctx, master, {
          type: 'triangle',
          freq,
          startOffset: idx * 0.14,
          duration: 0.32,
          peakGain: 0.65,
          attack: 0.005,
        });
        scheduleTone(ctx, master, {
          type: 'sine',
          freq: freq * 2,
          startOffset: idx * 0.14,
          duration: 0.14,
          peakGain: 0.2,
          attack: 0.004,
        });
      });
      break;
  }

  return true;
}

export async function playSound(
  soundId: string,
  volumePercent: number,
  loadBlob?: (id: string) => Promise<Blob | null>
): Promise<{ ok: boolean; error?: string }> {
  const safeVol = clampVolume(volumePercent);
  if (safeVol <= 0) return { ok: true };

  if (BUILT_IN_SOUND_IDS.has(soundId)) {
    const played = playBuiltInSynth(soundId as BuiltInSoundId, safeVol);
    return played
      ? { ok: true }
      : { ok: false, error: 'Trình duyệt không hỗ trợ Web Audio API.' };
  }

  if (loadBlob) {
    try {
      const blob = await loadBlob(soundId);
      if (blob) {
        stopAllSounds();
        const url = URL.createObjectURL(blob);
        activeHtmlAudioUrl = url;
        const audio = new Audio(url);
        audio.volume = safeVol / 100;
        activeHtmlAudio = audio;

        const cleanup = () => {
          if (activeCleanupTimer !== null) {
            window.clearTimeout(activeCleanupTimer);
            activeCleanupTimer = null;
          }
          if (activeHtmlAudio === audio) activeHtmlAudio = null;
          if (activeHtmlAudioUrl === url) activeHtmlAudioUrl = null;
          try {
            URL.revokeObjectURL(url);
          } catch {
            // Ignore
          }
        };

        audio.addEventListener('ended', cleanup, { once: true });
        audio.addEventListener('error', cleanup, { once: true });
        // Safety fallback revoke after 20s in case browser swallows ended event
        activeCleanupTimer = window.setTimeout(cleanup, 20_000);

        await audio.play();
        return { ok: true };
      }
    } catch {
      stopAllSounds();
      // Fall back softly to default built-in bell if custom audio fails autoplay
      const fallbackPlayed = playBuiltInSynth('library-bell', safeVol);
      return fallbackPlayed
        ? { ok: true }
        : { ok: false, error: 'Không thể phát âm thanh tùy chỉnh.' };
    }
  }

  const played = playBuiltInSynth('library-bell', safeVol);
  return played
    ? { ok: true }
    : { ok: false, error: 'Không thể phát âm thanh.' };
}

export function isInQuietHours(date: Date, quietHours: QuietHoursConfig): boolean {
  if (!quietHours.enabled) return false;
  if (!isValidHHMM(quietHours.start) || !isValidHHMM(quietHours.end)) return false;

  const [sh, sm] = quietHours.start.split(':').map(Number);
  const [eh, em] = quietHours.end.split(':').map(Number);
  const startMin = sh * 60 + sm;
  const endMin = eh * 60 + em;
  const currentMin = date.getHours() * 60 + date.getMinutes();

  if (startMin === endMin) return false;
  if (startMin < endMin) {
    return currentMin >= startMin && currentMin < endMin;
  }
  // Overnight window (e.g. 22:00 -> 06:00)
  return currentMin >= startMin || currentMin < endMin;
}

export type BrowserNotificationPermission = 'granted' | 'denied' | 'default' | 'unsupported';

export function getNotificationPermission(): BrowserNotificationPermission {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotificationPermission> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function sendBrowserNotification(title: string, body: string, tag: string): boolean {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }
  try {
    new Notification(title, {
      body,
      tag,
      renotify: false,
      silent: true, // Sound is managed by our Web Audio / audioAssets engine
    } as NotificationOptions);
    return true;
  } catch {
    return false;
  }
}
