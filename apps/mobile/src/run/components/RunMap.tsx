import { Component, useMemo, type ReactNode } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import type { GpsLock, RunPoint } from '../types';

type MapsModule = typeof import('react-native-maps');

let mapsModule: MapsModule | null | undefined;

function loadMaps(): MapsModule | null {
  if (mapsModule !== undefined) return mapsModule;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mapsModule = require('react-native-maps') as MapsModule;
  } catch {
    mapsModule = null;
  }
  return mapsModule;
}

const DARK_MAP = [
  { elementType: 'geometry', stylers: [{ color: '#121212' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8A8A8A' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#121212' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2A2A2A' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0B1C2A' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#14210A' }] },
];

export function GpsBadge({ lock }: { lock: GpsLock }) {
  const label =
    lock === 'locked' ? 'GPS locked' : lock === 'denied' ? 'Location off' : lock === 'searching' ? 'GPS searching' : 'GPS';
  const color = lock === 'locked' ? '#C7FF32' : lock === 'denied' ? '#FF6B6B' : '#A3A3A3';
  return (
    <View style={[styles.badge, { borderColor: 'rgba(255,255,255,0.12)' }]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

function FallbackMap({
  points,
  height,
  showRoute,
  lock,
  paused,
  bleed,
}: {
  points: RunPoint[];
  height: number;
  showRoute: boolean;
  lock: GpsLock;
  paused: boolean;
  bleed: boolean;
}) {
  const path = useMemo(() => {
    if (points.length < 2) return null;
    const lats = points.map((p) => p.lat);
    const lngs = points.map((p) => p.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const w = Math.max(maxLng - minLng, 0.0001);
    const h = Math.max(maxLat - minLat, 0.0001);
    return points
      .map((p, i) => {
        const x = ((p.lng - minLng) / w) * 280 + 20;
        const y = 200 - ((p.lat - minLat) / h) * 160 - 20;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  }, [points]);

  return (
    <View style={[styles.frame, bleed ? styles.bleed : null, { height }]}>
      <Svg width="100%" height="100%" viewBox="0 0 320 240" preserveAspectRatio="xMidYMid slice">
        <Path d="M0 0 H320 V240 H0 Z" fill="#121212" />
        <Path d="M20 40 H300 M20 90 H300 M20 140 H300 M20 190 H300" stroke="#1F1F1F" strokeWidth={1} />
        {showRoute && path ? (
          <>
            <Path d={path} stroke="#C7FF32" strokeOpacity={0.22} strokeWidth={12} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <Path d={path} stroke="#C7FF32" strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </>
        ) : null}
        <Circle cx={160} cy={120} r={8} fill="#FFFFFF" stroke="#C7FF32" strokeWidth={4} />
      </Svg>
      {bleed ? null : (
        <View style={styles.overlayTop}>
          <GpsBadge lock={lock} />
        </View>
      )}
      {paused && !bleed ? (
        <View style={styles.pausedPill}>
          <Text style={{ color: '#FFF', fontWeight: '800' }}>Paused</Text>
        </View>
      ) : null}
    </View>
  );
}

class MapErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) return this.props.fallback;
    return this.props.children;
  }
}

export function RunMap({
  points,
  height = 240,
  showRoute = true,
  lock = 'unknown',
  paused = false,
  bleed = false,
}: {
  points: RunPoint[];
  height?: number;
  showRoute?: boolean;
  lock?: GpsLock;
  paused?: boolean;
  /** Edge-to-edge, unframed map; the screen supplies its own chrome and fades. */
  bleed?: boolean;
}) {
  const maps = Platform.OS === 'web' ? null : loadMaps();
  const fallback = (
    <FallbackMap points={points} height={height} showRoute={showRoute} lock={lock} paused={paused} bleed={bleed} />
  );

  const coords = useMemo(
    () => points.map((point) => ({ latitude: point.lat, longitude: point.lng })),
    [points],
  );
  const last = coords[coords.length - 1];
  const initialRegion = last
    ? {
        latitude: last.latitude,
        longitude: last.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      }
    : {
        latitude: 37.78825,
        longitude: -122.4324,
        latitudeDelta: 0.04,
        longitudeDelta: 0.04,
      };

  if (!maps) return fallback;

  const { default: MapView, Marker, Polyline, PROVIDER_DEFAULT } = maps;

  return (
    <MapErrorBoundary fallback={fallback}>
      <View style={[styles.frame, bleed ? styles.bleed : null, { height }]}>
        <MapView
          style={StyleSheet.absoluteFill}
          provider={PROVIDER_DEFAULT}
          initialRegion={initialRegion}
          customMapStyle={Platform.OS === 'android' ? DARK_MAP : undefined}
          userInterfaceStyle="dark"
          mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
          showsPointsOfInterests={false}
          showsUserLocation={false}
          showsMyLocationButton={false}
          showsCompass={false}
          rotateEnabled={false}
          pitchEnabled={false}
        >
          {showRoute && coords.length > 1 ? (
            <>
              <Polyline coordinates={coords} strokeColor="rgba(199,255,50,0.22)" strokeWidth={14} lineCap="round" lineJoin="round" />
              <Polyline coordinates={coords} strokeColor="#C7FF32" strokeWidth={5} lineCap="round" lineJoin="round" />
            </>
          ) : null}
          {last ? (
            <Marker coordinate={last} anchor={{ x: 0.5, y: 0.5 }}>
              <View style={styles.meOuter}>
                <View style={styles.meInner} />
              </View>
            </Marker>
          ) : null}
        </MapView>
        {bleed ? null : (
          <View style={styles.overlayTop}>
            <GpsBadge lock={lock} />
          </View>
        )}
        {paused && !bleed ? (
          <View style={styles.pausedPill}>
            <Text style={{ color: '#FFF', fontWeight: '800' }}>Paused</Text>
          </View>
        ) : null}
      </View>
    </MapErrorBoundary>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: '#121212',
  },
  bleed: { borderRadius: 0, backgroundColor: '#06090A' },
  overlayTop: {
    position: 'absolute',
    top: 12,
    left: 12,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(18,18,18,0.88)',
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  meOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(199,255,50,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  meInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#C7FF32',
  },
  pausedPill: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: 16,
    backgroundColor: 'rgba(18,18,18,0.9)',
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
});
