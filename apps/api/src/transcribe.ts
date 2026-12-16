export type TranscribeResult =
  | { ok: true; text: string; provider: 'openai'; model: string }
  | { ok: false; error: 'missing_key' | 'too_large' | 'empty' | 'model_error'; message: string };

const MAX_BYTES = 4_500_000; // ~4.5MB decoded — well under Whisper 25MB

/** Transcribe a coach voice note with OpenAI Whisper. */
export async function transcribeCoachAudio(input: {
  audioBase64: string;
  mimeType?: string;
}): Promise<TranscribeResult> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) {
    return {
      ok: false,
      error: 'missing_key',
      message: 'Voice notes need OPENAI_API_KEY configured on the API.',
    };
  }

  const raw = input.audioBase64.replace(/^data:[^;]+;base64,/, '').trim();
  if (!raw) {
    return { ok: false, error: 'empty', message: 'No audio was sent.' };
  }

  let bytes: Buffer;
  try {
    bytes = Buffer.from(raw, 'base64');
  } catch {
    return { ok: false, error: 'empty', message: 'Audio payload was invalid.' };
  }

  if (!bytes.length) {
    return { ok: false, error: 'empty', message: 'Audio payload was empty.' };
  }
  if (bytes.length > MAX_BYTES) {
    return { ok: false, error: 'too_large', message: 'Voice note is too large. Keep it under about 90 seconds.' };
  }

  const mime = (input.mimeType ?? 'audio/m4a').trim() || 'audio/m4a';
  const ext = mime.includes('webm')
    ? 'webm'
    : mime.includes('mpeg') || mime.includes('mp3')
      ? 'mp3'
      : mime.includes('wav')
        ? 'wav'
        : 'm4a';
  const model = process.env.OPENAI_TRANSCRIBE_MODEL?.trim() || 'whisper-1';

  try {
    const form = new FormData();
    form.append('model', model);
    form.append('file', new Blob([new Uint8Array(bytes)], { type: mime }), `voice.${ext}`);
    form.append('response_format', 'json');

    const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}` },
      body: form,
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      return {
        ok: false,
        error: 'model_error',
        message: detail.slice(0, 180) || 'Could not transcribe that voice note.',
      };
    }

    const json = (await response.json()) as { text?: string };
    const text = String(json.text ?? '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!text) {
      return {
        ok: false,
        error: 'empty',
        message: 'I couldn’t catch any words — try again a little closer to the mic.',
      };
    }

    return { ok: true, text: text.slice(0, 2000), provider: 'openai', model };
  } catch {
    return { ok: false, error: 'model_error', message: 'Transcription failed. Check your connection and try again.' };
  }
}
