import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { Image, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { listSnaps } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { PressScale } from '@/src/ui/motion';
import { LIME } from '@/src/ui/vision/FlexVisionHeader';

const GAP = 10;
const HEIGHT = 138;
const NIGHT = '#040707';
/** The grey of the cards around these tiles, so each one reads as a box on the black page. */
const CARD = '#1B1B1B';
/** Middle of each tile's picture, above the label. */
const ART_Y = 54;

const BLUEBERRIES = require('../../../assets/photos/food/blueberries.jpg') as ImageSourcePropType;
const TOMATO = require('../../../assets/photos/food/tomato.jpg') as ImageSourcePropType;
const DAL = require('../../../assets/photos/food/dal.jpg') as ImageSourcePropType;
const OATS = require('../../../assets/photos/food/oats.jpg') as ImageSourcePropType;

/** The other three ways to log food. Each tile acts out what it opens: a lens, a pile of prints, a bowl to add. */
export function FuelShortcuts() {
  const [width, setWidth] = useState(0);
  const tile = Math.max(0, (width - GAP * 2) / 3);
  return (
    <View style={styles.row} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <Tile label="Search" hint="Search foods by name" width={tile} onPress={() => router.push('/nutrition/search')}>
        <SearchArt width={tile} />
      </Tile>
      <Tile label="My snaps" hint="Open the food photos you have taken" width={tile} onPress={() => router.push('/snaps')}>
        <SnapsArt width={tile} />
      </Tile>
      <Tile label="Custom food" hint="Add a food of your own" width={tile} onPress={() => router.push('/nutrition/custom-food')}>
        <CustomArt width={tile} />
      </Tile>
    </View>
  );
}

function Tile({ label, hint, width, onPress, children }: { label: string; hint: string; width: number; onPress: () => void; children: ReactNode }) {
  return (
    <PressScale accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} onPress={onPress} style={styles.tile}>
      {width > 0 ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {children}
          <Svg width={width} height={HEIGHT} style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id="fuelTileShade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset={0.52} stopColor={CARD} stopOpacity={0} />
                <Stop offset={0.8} stopColor={CARD} stopOpacity={0.92} />
                <Stop offset={1} stopColor={CARD} stopOpacity={1} />
              </LinearGradient>
            </Defs>
            <Rect width={width} height={HEIGHT} fill="url(#fuelTileShade)" />
          </Svg>
          <View style={[StyleSheet.absoluteFill, styles.rim]} />
        </View>
      ) : null}
      <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.15} style={[styles.label, { fontSize: Math.min(14, Math.max(11, width * 0.136)) }]}>
        {label}
      </Text>
    </PressScale>
  );
}

/** A square still placed so its point of interest (`x`, `y`, from 0 to 1) lands on a given spot. */
function Still({ source, size, x, y, atX, atY }: { source: ImageSourcePropType; size: number; x: number; y: number; atX: number; atY: number }) {
  return (
    <Image
      source={source}
      accessibilityIgnoresInvertColors
      style={{ position: 'absolute', width: size, height: size, left: atX - size * x, top: atY - size * y }}
    />
  );
}

const LENS = 29;

function SearchArt({ width }: { width: number }) {
  const size = Math.max(136, width * 1.12);
  const centre = width / 2;
  const rim = LENS * Math.SQRT1_2;
  return (
    <>
      <Still source={BLUEBERRIES} size={size} x={0.5} y={0.4} atX={centre} atY={ART_Y} />
      <View style={[StyleSheet.absoluteFill, styles.dim]} />
      <View style={[StyleSheet.absoluteFill, styles.lift]} />
      <View style={[styles.lens, { left: centre - LENS, top: ART_Y - LENS }]}>
        <Still source={BLUEBERRIES} size={size * 1.5} x={0.5} y={0.4} atX={LENS} atY={LENS} />
      </View>
      <Svg width={width} height={HEIGHT} style={StyleSheet.absoluteFill}>
        <Line x1={centre + rim + 2} y1={ART_Y + rim + 2} x2={centre + rim + 14} y2={ART_Y + rim + 14} stroke={LIME} strokeWidth={6} strokeLinecap="round" />
        <Circle cx={centre} cy={ART_Y} r={LENS} stroke={LIME} strokeWidth={3} fill="none" />
      </Svg>
    </>
  );
}

function SnapsArt({ width }: { width: number }) {
  const { db, account } = useApp();
  const [latest, setLatest] = useState<string | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (!db || !account) return;
      // Barcode look-ups are saved without a photo, so look back a little for one that has a picture.
      listSnaps(db, account.id, 12)
        .then((rows) => setLatest(rows.find((row) => row.localUri && row.localUri !== 'sample')?.localUri ?? null))
        .catch(() => setLatest(null));
    }, [db, account]),
  );
  const print = Math.min(62, width * 0.55);
  const box = { width: print, height: print };
  const left = (width - print) / 2;
  return (
    <>
      <View style={[styles.print, box, { left: left - print * 0.17, top: ART_Y - print / 2 - 5, transform: [{ rotate: '-13deg' }] }]}>
        <Image source={TOMATO} style={styles.printPhoto} accessibilityIgnoresInvertColors />
        <View style={[StyleSheet.absoluteFill, styles.printShade]} />
      </View>
      <View style={[styles.print, styles.printFront, box, { left: left + print * 0.14, top: ART_Y - print / 2 + 3, transform: [{ rotate: '7deg' }] }]}>
        <Image source={latest ? { uri: latest } : DAL} onError={() => setLatest(null)} style={styles.printPhoto} accessibilityIgnoresInvertColors />
      </View>
    </>
  );
}

function CustomArt({ width }: { width: number }) {
  const size = Math.max(136, width * 1.12);
  const centre = width / 2;
  const plusX = Math.min(centre + size * 0.27, width - 25);
  const plusY = ART_Y - 24;
  return (
    <>
      <Still source={OATS} size={size} x={0.5} y={0.5} atX={centre} atY={ART_Y + 4} />
      <View style={[StyleSheet.absoluteFill, styles.lift]} />
      <Svg width={width} height={HEIGHT} style={StyleSheet.absoluteFill}>
        <Circle cx={plusX} cy={plusY} r={17} fill={NIGHT} />
        <Circle cx={plusX} cy={plusY} r={14} fill={LIME} />
        <Path d={`M${plusX - 6} ${plusY} h12 M${plusX} ${plusY - 6} v12`} stroke="#0A0A0A" strokeWidth={2.8} strokeLinecap="round" />
      </Svg>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: GAP, marginBottom: 16 },
  tile: {
    flex: 1,
    height: HEIGHT,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: CARD,
    justifyContent: 'flex-end',
    paddingHorizontal: 4,
    paddingBottom: 14,
  },
  label: { color: '#FFFFFF', fontWeight: '800', letterSpacing: -0.1, textAlign: 'center' },
  /** The stills are shot on near-black; this raises that to the card grey so the box keeps its edges. */
  lift: { backgroundColor: 'rgba(255,255,255,0.085)' },
  rim: { borderRadius: 24, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  dim: { backgroundColor: 'rgba(4,7,7,0.36)' },
  lens: { position: 'absolute', width: LENS * 2, height: LENS * 2, borderRadius: LENS, overflow: 'hidden', backgroundColor: NIGHT },
  print: { position: 'absolute', borderRadius: 9, borderWidth: 3, borderColor: '#D9DCD6', overflow: 'hidden', backgroundColor: NIGHT },
  printFront: { borderColor: '#FFFFFF' },
  printPhoto: { width: '100%', height: '100%' },
  printShade: { backgroundColor: 'rgba(4,7,7,0.35)' },
});
