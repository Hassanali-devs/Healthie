import type { LabFlag, LabMarkerId } from '@flex/fitness-engine';
import { EncodingType, readAsStringAsync } from 'expo-file-system/legacy';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { apiHeaders } from './apiAuth';

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://127.0.0.1:8787').replace(/\/$/, '');

/** The hosted API takes bodies up to about 4.5 MB, and base64 is a third bigger than the file. */
const MAX_BASE64 = 4_300_000;

export type LabReportMime = 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif';
export type LabReading = { marker: LabMarkerId; value: number; unit: string; refLow: number | null; refHigh: number | null; flag: LabFlag | null };
export type ReadReport = { isLabReport: boolean; takenOn: string | null; markers: LabReading[] };
export type ReportFile = { base64: string; mimeType: LabReportMime };

export type ReportOutcome = { ok: true; report: ReadReport } | { ok: false; message: string };

/** A photo, made smaller so the text stays sharp but the upload stays light. */
export async function reportPhoto(uri: string): Promise<ReportFile | null> {
  try {
    const saved = await manipulateAsync(uri, [{ resize: { width: 1800 } }], { compress: 0.8, format: SaveFormat.JPEG, base64: true });
    return saved.base64 ? { base64: saved.base64, mimeType: 'image/jpeg' } : null;
  } catch {
    return null;
  }
}

export async function reportPdf(uri: string): Promise<ReportFile | null> {
  try {
    const base64 = await readAsStringAsync(uri, { encoding: EncodingType.Base64 });
    return base64 ? { base64, mimeType: 'application/pdf' } : null;
  } catch {
    return null;
  }
}

/** Sends the file to be read. Nothing is kept on the server. */
export async function readReport(file: ReportFile): Promise<ReportOutcome> {
  if (file.base64.length > MAX_BASE64) {
    return { ok: false, message: 'That file is too big to send. Take a photo of the page with the results instead.' };
  }
  try {
    const response = await fetch(`${API_URL}/v1/coach/report`, {
      method: 'POST',
      headers: await apiHeaders(),
      body: JSON.stringify({ fileBase64: file.base64, mimeType: file.mimeType }),
    });
    const json = (await response.json().catch(() => null)) as (ReadReport & { message?: string }) | null;
    if (!response.ok || !json) {
      return { ok: false, message: json?.message ?? 'I couldn’t read that report just now. Try again in a minute.' };
    }
    return { ok: true, report: { isLabReport: json.isLabReport === true, takenOn: json.takenOn ?? null, markers: Array.isArray(json.markers) ? json.markers : [] } };
  } catch {
    return { ok: false, message: 'I couldn’t reach the coach. Check your connection and try again.' };
  }
}
