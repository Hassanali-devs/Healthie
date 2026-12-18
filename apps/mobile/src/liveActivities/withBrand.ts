import { ensureLiveBrandAssets, liveBrandAssetsSync } from './brandAssets';
import type { LiveBrandUris } from './types';

/** Attaches the FLEX monogram + wordmark App Group file URIs when they are ready. */
export function withLiveBrand<T extends object>(props: T): T & LiveBrandUris {
  const brand = liveBrandAssetsSync();
  if (!brand.monogramUri) void ensureLiveBrandAssets();
  return {
    ...props,
    ...(brand.monogramUri ? { logoUri: brand.monogramUri, wordmarkUri: brand.wordmarkUri } : {}),
  };
}
