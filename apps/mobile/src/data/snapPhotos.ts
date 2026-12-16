import {
  copyAsync,
  deleteAsync,
  documentDirectory,
  makeDirectoryAsync,
} from 'expo-file-system/legacy';
import { Platform } from 'react-native';

function snapsRoot(): string | null {
  if (Platform.OS === 'web' || !documentDirectory) return null;
  return `${documentDirectory}snaps/`;
}

/** Ensure the on-device snaps folder exists. */
export async function ensureSnapDir(): Promise<string | null> {
  const root = snapsRoot();
  if (!root) return null;
  try {
    await makeDirectoryAsync(root, { intermediates: true });
  } catch {
    // Already exists.
  }
  return root;
}

/** Copy a cache/camera URI into durable app documents storage. */
export async function persistSnapPhoto(sourceUri: string, snapId: string): Promise<string> {
  const root = await ensureSnapDir();
  if (!root) return sourceUri;
  const dest = `${root}${snapId}.jpg`;
  try {
    await copyAsync({ from: sourceUri, to: dest });
    return dest;
  } catch {
    return sourceUri;
  }
}

export async function deleteSnapPhotoFile(localUri: string | null | undefined): Promise<void> {
  if (!localUri || Platform.OS === 'web') return;
  try {
    await deleteAsync(localUri, { idempotent: true });
  } catch {
    // Ignore missing files.
  }
}
