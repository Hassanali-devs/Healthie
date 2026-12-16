import { Redirect, useLocalSearchParams } from 'expo-router';

/** Legacy review route — forwards into Snap result. */
export default function ScanReviewRedirect() {
  const params = useLocalSearchParams<{ uri?: string; source?: string }>();
  return (
    <Redirect
      href={{
        pathname: '/snap/result',
        params: {
          uri: params.uri ?? 'sample',
          source: params.source ?? 'camera',
        },
      }}
    />
  );
}
