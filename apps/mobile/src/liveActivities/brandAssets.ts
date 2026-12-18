import { Platform } from 'react-native';

const APP_GROUP = 'group.com.flex.local';
const VERSION = 'v2';

export type LiveBrandAssets = {
  monogramUri: string;
  wordmarkUri: string;
};

let cached: LiveBrandAssets | null = null;
let pending: Promise<LiveBrandAssets | null> | null = null;

/** Last resolved URIs, or empty strings while the copy is still in flight. */
export function liveBrandAssetsSync(): LiveBrandAssets {
  return cached ?? { monogramUri: '', wordmarkUri: '' };
}

/**
 * Widget extensions cannot read the app bundle's Metro assets, so the logo PNGs are
 * copied into the shared App Group container where `Image uiImage` can load them.
 */
export function ensureLiveBrandAssets(): Promise<LiveBrandAssets | null> {
  if (cached) return Promise.resolve(cached);
  if (Platform.OS !== 'ios') return Promise.resolve(null);
  pending ??= copyAssets()
    .then((assets) => {
      cached = assets;
      return assets;
    })
    .catch(() => null)
    .finally(() => {
      pending = null;
    });
  return pending;
}

async function copyAssets(): Promise<LiveBrandAssets | null> {
  const { Directory, File, Paths } = await import('expo-file-system');
  const { Asset } = await import('expo-asset');
  const container = Paths.appleSharedContainers?.[APP_GROUP];
  if (!container) return null;
  const dir = new Directory(container, 'live-brand');
  if (!dir.exists) dir.create({ idempotent: true, intermediates: true });

  const sources = {
    monogramUri: require('../../assets/live/flex-monogram.png'),
    wordmarkUri: require('../../assets/live/flex-wordmark.png'),
  } as const;

  const out: LiveBrandAssets = { monogramUri: '', wordmarkUri: '' };
  for (const key of Object.keys(sources) as (keyof LiveBrandAssets)[]) {
    const target = new File(dir, `${key}-${VERSION}.png`);
    if (!target.exists) {
      const asset = Asset.fromModule(sources[key]);
      await asset.downloadAsync();
      const local = asset.localUri ?? asset.uri;
      if (!local) continue;
      new File(local).copy(target);
    }
    out[key] = target.uri;
  }
  return out.monogramUri ? out : null;
}
