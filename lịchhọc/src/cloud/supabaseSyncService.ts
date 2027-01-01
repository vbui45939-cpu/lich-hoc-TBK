import {
  DEFAULT_CLOUD_SYNC_CONFIG,
  getSupabaseClient,
  isSupabaseConfigured,
} from './supabaseClient';
import type { SharedSchedulePayload } from '../engine/scheduleUtilities';
import type { ScheduleState } from '../types/schedule';

export interface CloudSyncResult<T = void> {
  synced: boolean;
  reason?: 'disabled' | 'unconfigured' | 'unauthenticated' | 'network_error';
  data?: T;
  error?: string;
}

export interface SharedTimetableRow {
  slug: string;
  label: string;
  week_start_iso: string;
  payload: SharedSchedulePayload;
  revoked_at: string | null;
  expires_at: string | null;
}

export function generateShareSlug(length = 10): string {
  const alphabet = 'abcdefghijkmnpqrstuvwxyz23456789';
  let result = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint8Array(length);
    crypto.getRandomValues(buf);
    for (let i = 0; i < length; i += 1) {
      result += alphabet[buf[i] % alphabet.length];
    }
    return result;
  }
  for (let i = 0; i < length; i += 1) {
    result += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return result;
}

/**
 * Checks whether cloud sync can run. Always safe to call even in offline/demo mode.
 */
export function canUseCloudSync(cloudSyncEnabled = DEFAULT_CLOUD_SYNC_CONFIG.cloudSyncEnabled): {
  allowed: boolean;
  reason?: 'disabled' | 'unconfigured';
} {
  if (!cloudSyncEnabled) return { allowed: false, reason: 'disabled' };
  if (!isSupabaseConfigured()) return { allowed: false, reason: 'unconfigured' };
  return { allowed: true };
}

/**
 * Optional parallel push of Local-First state to Supabase.
 * Strictly NO-OP when `cloudSyncEnabled` is false so TutorNoteDB is never disrupted.
 */
export async function syncWorkspaceToCloud(
  state: ScheduleState,
  options: {
    cloudSyncEnabled?: boolean;
    accessToken?: string;
    userId?: string;
  } = {}
): Promise<CloudSyncResult> {
  const check = canUseCloudSync(options.cloudSyncEnabled);
  if (!check.allowed) return { synced: false, reason: check.reason };
  if (!options.accessToken || !options.userId) {
    return { synced: false, reason: 'unauthenticated' };
  }

  const client = getSupabaseClient();
  if (!client) return { synced: false, reason: 'unconfigured' };

  const scheduleRows = state.events.map((ev) => ({
    id: ev.id,
    owner_id: options.userId,
    title: ev.title,
    subject: ev.subject,
    layer: ev.layer,
    category: ev.category,
    date: ev.date,
    start_time: ev.startTime,
    end_time: ev.endTime,
    location: ev.location ?? null,
    goal: ev.goal ?? null,
    homework: ev.homework ?? null,
    private_notes: ev.notes ?? null,
    color: ev.color ?? null,
    custom_color: ev.customColor ?? null,
    card_style: ev.cardStyle ?? null,
    sticker: ev.sticker ?? null,
    billable: Boolean(ev.billable),
    fee_per_session: ev.feePerSession ?? null,
    updated_at: new Date().toISOString(),
  }));

  const res = await client.request('/rest/v1/schedules', {
    method: 'POST',
    accessToken: options.accessToken,
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: scheduleRows,
  });

  if (!res.ok) {
    return { synced: false, reason: 'network_error', error: res.error };
  }
  return { synced: true };
}

/**
 * Publishes a sanitized read-only timetable snapshot to `shared_timetables`.
 * Explicitly omits `privateNotes`, `billable`, `feePerSession`, and QR/bank data.
 */
export async function upsertSharedTimetableInCloud(
  payload: SharedSchedulePayload,
  slug: string,
  options: {
    cloudSyncEnabled?: boolean;
    accessToken?: string;
    userId?: string;
    expiresAt?: string | null;
  } = {}
): Promise<CloudSyncResult<{ slug: string }>> {
  const check = canUseCloudSync(options.cloudSyncEnabled);
  if (!check.allowed) return { synced: false, reason: check.reason, data: { slug } };
  if (!options.accessToken || !options.userId) {
    return { synced: false, reason: 'unauthenticated', data: { slug } };
  }

  const client = getSupabaseClient();
  if (!client) return { synced: false, reason: 'unconfigured', data: { slug } };

  const res = await client.request('/rest/v1/shared_timetables', {
    method: 'POST',
    accessToken: options.accessToken,
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: {
      slug,
      owner_id: options.userId,
      label: payload.label,
      week_start_iso: payload.weekStartISO,
      payload,
      revoked_at: null,
      expires_at: options.expiresAt ?? null,
    },
  });

  if (!res.ok) {
    return { synced: false, reason: 'network_error', error: res.error, data: { slug } };
  }
  return { synced: true, data: { slug } };
}

/**
 * Marks the previous slug as revoked (`revoked_at = now()`) and generates a fresh slug.
 * Works safely in local-only mode by rotating the slug immediately without failing.
 */
export async function revokeAndRotateShareSlug(
  previousSlug: string,
  payload: SharedSchedulePayload,
  options: {
    cloudSyncEnabled?: boolean;
    accessToken?: string;
    userId?: string;
  } = {}
): Promise<CloudSyncResult<{ previousSlug: string; nextSlug: string; revokedAt: string }>> {
  const revokedAt = new Date().toISOString();
  const nextSlug = generateShareSlug(10);

  const check = canUseCloudSync(options.cloudSyncEnabled);
  if (!check.allowed || !options.accessToken || !options.userId) {
    return {
      synced: false,
      reason: !check.allowed ? check.reason : 'unauthenticated',
      data: { previousSlug, nextSlug, revokedAt },
    };
  }

  const client = getSupabaseClient();
  if (!client) {
    return {
      synced: false,
      reason: 'unconfigured',
      data: { previousSlug, nextSlug, revokedAt },
    };
  }

  // 1. Revoke old slug immediately
  const revokeRes = await client.request(
    `/rest/v1/shared_timetables?slug=eq.${encodeURIComponent(previousSlug)}&owner_id=eq.${encodeURIComponent(options.userId)}`,
    {
      method: 'PATCH',
      accessToken: options.accessToken,
      body: { revoked_at: revokedAt },
    }
  );

  // 2. Insert new active slug with sanitized payload
  const insertRes = await upsertSharedTimetableInCloud(payload, nextSlug, {
    cloudSyncEnabled: true,
    accessToken: options.accessToken,
    userId: options.userId,
  });

  if (!revokeRes.ok || !insertRes.synced) {
    return {
      synced: false,
      reason: 'network_error',
      error: revokeRes.error || insertRes.error,
      data: { previousSlug, nextSlug, revokedAt },
    };
  }

  return {
    synced: true,
    data: { previousSlug, nextSlug, revokedAt },
  };
}
