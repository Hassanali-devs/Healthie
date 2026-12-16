import {
  copyAsync,
  deleteAsync,
  documentDirectory,
  makeDirectoryAsync,
} from 'expo-file-system/legacy';
import { Platform } from 'react-native';

function voiceRoot(): string | null {
  if (Platform.OS === 'web' || !documentDirectory) return null;
  return `${documentDirectory}coach-voice/`;
}

export async function ensureCoachVoiceDir(): Promise<string | null> {
  const root = voiceRoot();
  if (!root) return null;
  try {
    await makeDirectoryAsync(root, { intermediates: true });
  } catch {
    // Already exists.
  }
  return root;
}

/** Copy a recorder cache URI into durable app documents storage. */
export async function persistCoachVoice(sourceUri: string, messageId: string): Promise<string> {
  const root = await ensureCoachVoiceDir();
  if (!root) return sourceUri;
  const dest = `${root}${messageId}.m4a`;
  try {
    await copyAsync({ from: sourceUri, to: dest });
    return dest;
  } catch {
    return sourceUri;
  }
}

export async function deleteCoachVoiceFile(localUri: string | null | undefined): Promise<void> {
  if (!localUri || Platform.OS === 'web') return;
  try {
    await deleteAsync(localUri, { idempotent: true });
  } catch {
    // Ignore missing files.
  }
}
