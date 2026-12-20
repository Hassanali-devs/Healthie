import { fallbackPlate, type MealVisionResult } from '@flex/fitness-engine';
import { EncodingType, readAsStringAsync } from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import { apiHeaders } from './apiAuth';

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://127.0.0.1:8787').replace(/\/$/, '');

async function readBase64(uri: string): Promise<{ base64: string; mimeType: string } | null> {
  try {
    if (Platform.OS === 'web') {
      const response = await fetch(uri);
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
      return { base64, mimeType: blob.type || 'image/jpeg' };
    }
    const base64 = await readAsStringAsync(uri, { encoding: EncodingType.Base64 });
    const mimeType = uri.toLowerCase().includes('.png') ? 'image/png' : 'image/jpeg';
    return { base64, mimeType };
  } catch {
    return null;
  }
}

export async function estimateMealFromPhoto(input: {
  uri?: string | null;
  source: 'sample' | 'camera' | 'library';
}): Promise<MealVisionResult> {
  if (input.source === 'sample' || !input.uri || input.uri === 'sample') {
    return fallbackPlate('sample');
  }

  const file = await readBase64(input.uri);
  if (!file) return fallbackPlate(input.source);

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    const response = await fetch(`${API_URL}/v1/meals/vision`, {
      method: 'POST',
      headers: await apiHeaders(),
      body: JSON.stringify({
        imageBase64: file.base64,
        mimeType: file.mimeType,
        source: input.source,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!response.ok) return fallbackPlate(input.source);
    const json = (await response.json()) as MealVisionResult;
    // Trust an explicit empty draft from the API — do not replace with another fake plate.
    if (
      (json?.provider === 'openai' || json?.provider === 'anthropic') &&
      Array.isArray(json.items)
    ) {
      return json;
    }
    if (json?.provider === 'catalog-fallback' && Array.isArray(json.items)) return json;
    if (!json?.items?.length) return fallbackPlate(input.source);
    return json;
  } catch {
    return fallbackPlate(input.source);
  }
}
