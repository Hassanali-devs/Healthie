import type { SnapAnalyzeRequest, SnapProfileContext, SnapResult } from '@flex/contracts';
import { EncodingType, readAsStringAsync } from 'expo-file-system/legacy';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';
import { getSupabase } from './supabase';

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://127.0.0.1:8787').replace(/\/$/, '');

export type SnapClientError = {
  error: 'unreachable' | 'too_large' | 'model_error' | 'not_food' | 'invalid_request' | 'unauthorized' | 'rate_limited';
  message: string;
};

export type SnapClientOutcome =
  | { ok: true; result: SnapResult }
  | { ok: false; error: SnapClientError };

/** Downscale + JPEG compress so uploads stay well under the API body limit. */
export async function prepareSnapImage(uri: string): Promise<{ uri: string; base64: string; mimeType: string } | null> {
  try {
    let workingUri = uri;
    try {
      // Keep uploads under Vercel’s ~4.5MB body limit (base64 expands ~33%).
      const saved = await manipulateAsync(uri, [{ resize: { width: 1280 } }], {
        compress: 0.7,
        format: SaveFormat.JPEG,
        base64: true,
      });
      if (saved.base64) {
        return { uri: saved.uri, base64: saved.base64, mimeType: 'image/jpeg' };
      }
      workingUri = saved.uri;
    } catch {
      // Fall through to raw base64 read.
    }

    if (Platform.OS === 'web') {
      const response = await fetch(workingUri);
      const blob = await response.blob();
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result ?? '');
          const comma = result.indexOf(',');
          resolve(comma >= 0 ? result.slice(comma + 1) : result);
        };
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });
      return { uri: workingUri, base64, mimeType: blob.type || 'image/jpeg' };
    }

    const base64 = await readAsStringAsync(workingUri, { encoding: EncodingType.Base64 });
    return { uri: workingUri, base64, mimeType: 'image/jpeg' };
  } catch {
    return null;
  }
}

async function authHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const supabase = getSupabase();
    const session = supabase ? (await supabase.auth.getSession()).data.session : null;
    if (session?.access_token) {
      headers.Authorization = `Bearer ${session.access_token}`;
    }
  } catch {
    // Anon LAN testing is allowed by the API.
  }
  return headers;
}

export async function analyzeSnapPhoto(input: {
  uri?: string | null;
  source: 'camera' | 'library' | 'sample' | 'barcode';
  barcode?: string;
  profile?: SnapProfileContext;
  signal?: AbortSignal;
}): Promise<SnapClientOutcome> {
  if (input.signal?.aborted) {
    return { ok: false, error: { error: 'invalid_request', message: 'Analysis cancelled.' } };
  }

  if (input.source === 'sample' && (!input.uri || input.uri === 'sample')) {
    return postAnalyze({ source: 'sample', profile: input.profile }, input.signal);
  }

  if (input.barcode && !input.uri) {
    return postAnalyze({ source: 'barcode', barcode: input.barcode, profile: input.profile }, input.signal);
  }

  if (!input.uri || input.uri === 'sample') {
    return { ok: false, error: { error: 'invalid_request', message: 'Missing photo.' } };
  }

  const file = await prepareSnapImage(input.uri);
  if (!file) {
    return { ok: false, error: { error: 'invalid_request', message: 'Could not read this photo.' } };
  }
  if (input.signal?.aborted) {
    return { ok: false, error: { error: 'invalid_request', message: 'Analysis cancelled.' } };
  }

  return postAnalyze(
    {
      imageBase64: file.base64,
      mimeType: file.mimeType,
      source: input.source === 'barcode' ? 'camera' : input.source,
      barcode: input.barcode,
      profile: input.profile,
    },
    input.signal,
  );
}

async function postAnalyze(body: SnapAnalyzeRequest, externalSignal?: AbortSignal): Promise<SnapClientOutcome> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45_000);
    const onAbort = () => controller.abort();
    externalSignal?.addEventListener('abort', onAbort);
    if (externalSignal?.aborted) controller.abort();
    const response = await fetch(`${API_URL}/v1/snap/analyze`, {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onAbort);

    if (response.status === 413) {
      return { ok: false, error: { error: 'too_large', message: 'Photo is too large. Retake closer.' } };
    }
    if (response.status === 401) {
      return { ok: false, error: { error: 'unauthorized', message: 'Sign in to use Snap.' } };
    }
    if (response.status === 429) {
      return { ok: false, error: { error: 'rate_limited', message: 'Too many snaps. Wait a minute.' } };
    }
    if (!response.ok) {
      const json = (await response.json().catch(() => null)) as SnapClientError | null;
      const code = json?.error;
      const mapped =
        code === 'not_food' ||
        code === 'too_large' ||
        code === 'invalid_request' ||
        code === 'unauthorized' ||
        code === 'rate_limited' ||
        code === 'unreachable' ||
        code === 'model_error'
          ? code
          : 'model_error';
      return {
        ok: false,
        error: {
          error: mapped,
          message: json?.message || `Snap failed (${response.status}).`,
        },
      };
    }

    const json = (await response.json()) as SnapResult;
    if (!json?.kind || !json?.title) {
      return { ok: false, error: { error: 'model_error', message: 'Unreadable snap response.' } };
    }
    return { ok: true, result: json };
  } catch (cause) {
    if (
      (cause instanceof Error && cause.name === 'AbortError') ||
      externalSignal?.aborted
    ) {
      return { ok: false, error: { error: 'invalid_request', message: 'Analysis cancelled.' } };
    }
    return {
      ok: false,
      error: {
        error: 'unreachable',
        message: 'Cannot reach the FLEX API. Check Wi‑Fi and that the API is running.',
      },
    };
  }
}

export async function lookupProductBarcode(barcode: string, profile?: SnapProfileContext): Promise<SnapClientOutcome> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20_000);
    const response = await fetch(`${API_URL}/v1/products/${encodeURIComponent(barcode)}`, {
      headers: await authHeaders(),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!response.ok) {
      // Fall back to analyze with barcode only.
      return postAnalyze({ source: 'barcode', barcode, profile });
    }
    const json = (await response.json()) as SnapResult;
    return { ok: true, result: json };
  } catch {
    return postAnalyze({ source: 'barcode', barcode, profile });
  }
}

export function snapApiBaseUrl(): string {
  return API_URL;
}
