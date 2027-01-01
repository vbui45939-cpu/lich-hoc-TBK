// Optional Supabase client configuration for parallel cloud sync.
// Default: DISABLED so Local-First (localStorage + TutorNoteDB IndexedDB) always works offline.

export interface SupabaseEnvConfig {
  url: string;
  anonKey: string;
  configured: boolean;
}

export interface SupabaseClientConfig {
  /** Master flag for optional cloud sync. Defaults to false for offline/demo builds. */
  cloudSyncEnabled: boolean;
  env: SupabaseEnvConfig;
}

function readEnv(key: 'VITE_SUPABASE_URL' | 'VITE_SUPABASE_ANON_KEY'): string {
  try {
    const val = (import.meta.env as Record<string, string | undefined>)[key];
    return typeof val === 'string' ? val.trim() : '';
  } catch {
    return '';
  }
}

export const SUPABASE_ENV: SupabaseEnvConfig = (() => {
  const url = readEnv('VITE_SUPABASE_URL').replace(/\/+$/, '');
  const anonKey = readEnv('VITE_SUPABASE_ANON_KEY');
  return {
    url,
    anonKey,
    configured: Boolean(url && anonKey && /^https?:\/\//i.test(url)),
  };
})();

/**
 * Default client config — `cloudSyncEnabled` stays `false` in the local-first demo build.
 * Turn it on only when valid Supabase env vars are configured and user opts in.
 */
export const DEFAULT_CLOUD_SYNC_CONFIG: SupabaseClientConfig = {
  cloudSyncEnabled: false,
  env: SUPABASE_ENV,
};

export interface LightweightSupabaseClient {
  url: string;
  anonKey: string;
  request: <T = unknown>(
    path: string,
    options?: {
      method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
      body?: unknown;
      accessToken?: string;
      headers?: Record<string, string>;
    }
  ) => Promise<{ ok: boolean; status: number; data: T | null; error?: string }>;
}

let cachedClient: LightweightSupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return SUPABASE_ENV.configured;
}

/**
 * Returns a lightweight zero-dependency PostgREST client when env vars are present,
 * or `null` when Supabase is not configured. Never throws on missing credentials.
 */
export function getSupabaseClient(): LightweightSupabaseClient | null {
  if (!SUPABASE_ENV.configured) return null;
  if (cachedClient) return cachedClient;

  cachedClient = {
    url: SUPABASE_ENV.url,
    anonKey: SUPABASE_ENV.anonKey,
    async request<T = unknown>(
      path: string,
      options: {
        method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
        body?: unknown;
        accessToken?: string;
        headers?: Record<string, string>;
      } = {}
    ) {
      try {
        const headers: Record<string, string> = {
          apikey: SUPABASE_ENV.anonKey,
          Authorization: `Bearer ${options.accessToken || SUPABASE_ENV.anonKey}`,
          'Content-Type': 'application/json',
          ...(options.headers ?? {}),
        };
        const response = await fetch(`${SUPABASE_ENV.url}${path}`, {
          method: options.method ?? 'GET',
          headers,
          body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        });
        const text = await response.text();
        let data: T | null = null;
        if (text) {
          try {
            data = JSON.parse(text) as T;
          } catch {
            data = null;
          }
        }
        if (!response.ok) {
          return {
            ok: false,
            status: response.status,
            data,
            error: `Supabase HTTP ${response.status}`,
          };
        }
        return { ok: true, status: response.status, data };
      } catch (err) {
        return {
          ok: false,
          status: 0,
          data: null,
          error: err instanceof Error ? err.message : 'Lỗi kết nối Supabase.',
        };
      }
    },
  };

  return cachedClient;
}
