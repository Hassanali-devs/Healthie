import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent, type StyleProp, type TextStyle } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { settleIn } from '@/src/ui/motion';

/** Parks an empty tank's surface just out of sight, so a day with nothing logged shows no water at all. */
const EMPTY_SINK = 10;
/** The bottle's collar, as a share of its height. A full day brings the water up to here. */
const COLLAR = 0.2;
/** How much taller a surge makes the waves. */
const SURGE = 1.3;

type TankSize = { width: number; height: number };
type BubbleSpec = { x: number; size: number; duration: number; delay: number };
/** A droplet's launch speed. All droplets share one gravity, so slow ones drop back first. */
type SpraySpec = { vx: number; vy: number; size: number };

export type TankLook = {
  /** Multiplies wave height, the drop and the bottle's movement. Timing follows its square root, as real water does. */
  scale: number;
  bubbles: BubbleSpec[];
  spray: SpraySpec[];
};

export const cardTank: TankLook = {
  scale: 1,
  bubbles: [
    { x: 0.16, size: 5, duration: 3600, delay: 0 },
    { x: 0.27, size: 3, duration: 2900, delay: 1300 },
    { x: 0.72, size: 4, duration: 3300, delay: 700 },
    { x: 0.86, size: 6, duration: 4200, delay: 1900 },
  ],
  spray: [
    { vx: -30, vy: 72, size: 4 },
    { vx: -14, vy: 106, size: 5 },
    { vx: 4, vy: 84, size: 3.5 },
    { vx: 17, vy: 98, size: 4.5 },
    { vx: 31, vy: 62, size: 3 },
  ],
};

export const screenTank: TankLook = {
  scale: 2,
  bubbles: [
    { x: 0.07, size: 7, duration: 7200, delay: 0 },
    { x: 0.18, size: 4, duration: 5600, delay: 2100 },
    { x: 0.29, size: 10, duration: 8200, delay: 900 },
    { x: 0.41, size: 5, duration: 6100, delay: 3300 },
    { x: 0.6, size: 6, duration: 6900, delay: 1500 },
    { x: 0.7, size: 4, duration: 5200, delay: 400 },
    { x: 0.81, size: 11, duration: 8800, delay: 2700 },
    { x: 0.93, size: 6, duration: 6400, delay: 3900 },
  ],
  spray: [
    { vx: -96, vy: 170, size: 5 },
    { vx: -70, vy: 244, size: 8 },
    { vx: -46, vy: 176, size: 5 },
    { vx: -28, vy: 312, size: 7 },
    { vx: -10, vy: 222, size: 10 },
    { vx: 8, vy: 340, size: 5 },
    { vx: 26, vy: 196, size: 8 },
    { vx: 48, vy: 286, size: 6 },
    { vx: 72, vy: 160, size: 9 },
    { vx: 102, vy: 214, size: 4 },
  ],
};

export type WaterTank = {
  look: TankLook;
  size: TankSize | null;
  /** 0–1 fill, animated. Stops at 1 however much is logged. */
  level: SharedValue<number>;
  /** Millilitres, animated in step with `level` but never capped. */
  amount: SharedValue<number>;
  /** Y of the calm waterline, in tank coordinates. */
  surface: SharedValue<number>;
  /** 0–1 extra wave height while the water is stirred. */
  slosh: SharedValue<number>;
  /** Bottle knock after a pour; springs through zero. */
  kick: SharedValue<number>;
  drop: SharedValue<number>;
  splash: SharedValue<number>;
  /** 0–1 once, when the goal is reached. */
  fizz: SharedValue<number>;
  still: boolean;
  /** How long a drop takes to land. */
  fallMs: number;
  pour: () => void;
  celebrate: () => void;
  onTankLayout: (event: LayoutChangeEvent) => void;
  /** Goes on the bottle's box, a direct child of the tank: the bottle is the gauge. */
  onBottleLayout: (event: LayoutChangeEvent) => void;
};

function surge(strength: number, wait: number, pace: number) {
  return withDelay(
    wait,
    withSequence(
      withTiming(strength, { duration: 160 * pace }),
      withTiming(0, { duration: 2000 * pace, easing: Easing.out(Easing.quad) }),
    ),
  );
}

/** Drives a tank of water that fills with the day's total and reacts to every pour. */
export function useWaterTank(ml: number, goalMl: number, look: TankLook = cardTank): WaterTank {
  const still = useReducedMotion();
  const [size, setSize] = useState<TankSize | null>(null);
  const [fullY, setFullY] = useState(0);
  const height = size?.height ?? 0;
  const pace = Math.sqrt(look.scale);
  const fallMs = Math.round(280 * pace);
  const empty = height + EMPTY_SINK * look.scale;
  const level = useSharedValue(0);
  const amount = useSharedValue(0);
  const slosh = useSharedValue(0);
  const kick = useSharedValue(0);
  const drop = useSharedValue(0);
  const splash = useSharedValue(0);
  const fizz = useSharedValue(0);
  const lastPour = useRef(0);
  const last = useRef({ ml: 0, goalMl, at: 0 });

  const onTankLayout = useCallback((event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout;
    if (!next.width || !next.height) return; // A hidden screen measures zero, and a wave cannot be drawn from that.
    setSize((prev) => (prev && prev.width === next.width && prev.height === next.height ? prev : { width: next.width, height: next.height }));
  }, []);
  const onBottleLayout = useCallback((event: LayoutChangeEvent) => {
    const { y, height: tall } = event.nativeEvent.layout;
    setFullY(y + tall * COLLAR);
  }, []);

  useEffect(() => {
    const from = last.current;
    if (ml === from.ml && goalMl === from.goalMl) return;
    const now = Date.now();
    const drains = ml < from.ml;
    // Rise as the drop lands, or after the same beat when nothing was poured. Quick repeat taps keep climbing without a pause.
    const landing = lastPour.current ? lastPour.current + fallMs - now : fallMs;
    const wait = drains || now - from.at < 900 ? 0 : Math.max(0, landing);
    last.current = { ml, goalMl, at: now };
    const glide = (to: number) => (still ? to : withDelay(wait, withTiming(to, { duration: 1100 * pace, easing: settleIn })));
    level.set(glide(goalMl > 0 ? Math.min(1, ml / goalMl) : 0));
    amount.set(glide(ml));
    // A pour stirs the water itself. Filling on arrival and draining on undo need their own push.
    if (!still && now - lastPour.current > 1500) slosh.set(surge(drains ? 0.5 : 0.8, wait, pace));
  }, [ml, goalMl, still, fallMs, pace, level, amount, slosh]);

  const surface = useDerivedValue(() => empty - level.value * (empty - fullY), [empty, fullY]);

  const pour = useCallback(() => {
    const now = Date.now();
    // Let a drop that is already falling land rather than snapping it back to the top.
    if (still || now - lastPour.current < fallMs) return;
    lastPour.current = now;
    drop.set(0);
    drop.set(withTiming(1, { duration: fallMs, easing: Easing.in(Easing.quad) }));
    splash.set(0);
    splash.set(withDelay(fallMs, withTiming(1, { duration: 720 * pace, easing: Easing.linear })));
    slosh.set(surge(1, fallMs, pace));
    kick.set(withDelay(fallMs, withSequence(withTiming(1, { duration: 150 }), withSpring(0, { damping: 5, stiffness: 70, mass: 1 }))));
  }, [still, fallMs, pace, drop, splash, slosh, kick]);

  const celebrate = useCallback(() => {
    if (still) return;
    fizz.set(0);
    fizz.set(withDelay(fallMs, withTiming(1, { duration: 3200, easing: Easing.linear })));
  }, [still, fallMs, fizz]);

  return useMemo(
    () => ({ look, size, level, amount, surface, slosh, kick, drop, splash, fizz, still, fallMs, pour, celebrate, onTankLayout, onBottleLayout }),
    [look, size, level, amount, surface, slosh, kick, drop, splash, fizz, still, fallMs, pour, celebrate, onTankLayout, onBottleLayout],
  );
}

/** Endless 0→1 ramp. Stays parked at 0 under Reduce Motion. */
function useLoop(duration: number, still: boolean, delay = 0): SharedValue<number> {
  const t = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    t.value = withDelay(delay, withRepeat(withTiming(1, { duration, easing: Easing.linear }), -1, false));
    return () => {
      cancelAnimation(t);
      t.value = 0;
    };
  }, [t, duration, still, delay]);
  return t;
}

/** A sine line of `waves` periods around `y`, as cubics. */
function sinePath(y: number, amp: number, wavelength: number, waves: number): string {
  const half = wavelength / 2;
  const reach = amp / 0.75;
  let d = `M0 ${y}`;
  for (let i = 0; i < waves * 2; i += 1) {
    const dy = i % 2 === 0 ? -reach : reach;
    d += ` c${half * 0.3642} ${dy} ${half * 0.6358} ${dy} ${half} 0`;
  }
  return d;
}

/**
 * One body of water: a thin wavy strip over a plain block, so a full-screen tank doesn't need a
 * full-screen Svg bitmap per layer. Fills are solid and any see-through is applied to the pair,
 * which keeps their overlap invisible. `Depth` does the shading.
 */
function Wave({
  tank,
  size,
  amp,
  wavelength,
  duration,
  reverse,
  color,
  opacity = 1,
  crest,
}: {
  tank: WaterTank;
  size: TankSize;
  amp: number;
  wavelength: number;
  duration: number;
  reverse?: boolean;
  color: string;
  opacity?: number;
  crest: number;
}) {
  const { surface, slosh, still } = tank;
  const t = useLoop(duration, still);
  // One spare period, so sliding by exactly one wavelength loops without a seam.
  const waves = Math.ceil(size.width / wavelength) + 1;
  const width = waves * wavelength;
  // Furthest a surge reaches either side of the waterline.
  const reach = Math.ceil(amp * (1 + SURGE)) + 2;
  const mid = Math.ceil(amp) + 2;
  const tall = mid + reach + 2;
  const line = sinePath(mid, amp, wavelength, waves);

  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: surface.value - reach }] }), [reach]);
  const roll = useAnimatedStyle(() => {
    const swell = 1 + slosh.value * SURGE;
    return {
      transform: [
        { translateX: (reverse ? t.value - 1 : -t.value) * wavelength },
        // Scale about the waterline rather than the strip's centre, so crests and troughs grow evenly.
        { translateY: (tall / 2 - mid) * (swell - 1) },
        { scaleY: swell },
      ],
    };
  }, [wavelength, tall, mid, reverse]);
  const strip = [styles.layer, { top: reach - mid, width, height: tall }, roll];

  return (
    <Animated.View style={[styles.layer, rise]}>
      <View style={{ width: size.width, height: size.height + reach, opacity }}>
        <Animated.View style={strip}>
          <Svg width={width} height={tall}>
            <Path d={`${line} V${tall} H0 Z`} fill={color} />
          </Svg>
        </Animated.View>
        <View style={[styles.layer, { top: reach * 2, width: size.width, height: size.height, backgroundColor: color }]} />
      </View>
      <Animated.View style={strip}>
        <Svg width={width} height={tall}>
          <Path d={line} fill="none" stroke="#BFE6FF" strokeOpacity={crest} strokeWidth={1} />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

/** Darkness gathering below the waterline. Starts clear, so it needs no wavy edge of its own. */
function Depth({ tank, size }: { tank: WaterTank; size: TankSize }) {
  const { surface } = tank;
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: surface.value }] }));
  return (
    <Animated.View style={[styles.layer, style]}>
      <Svg width={size.width} height={size.height}>
        <Defs>
          <LinearGradient id="waterDepth" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#04182B" stopOpacity={0} />
            <Stop offset="0.3" stopColor="#04182B" stopOpacity={0.5} />
            <Stop offset="0.75" stopColor="#04182B" stopOpacity={0.88} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width={size.width} height={size.height} fill="url(#waterDepth)" />
      </Svg>
    </Animated.View>
  );
}

function Bubble({ tank, size, spec }: { tank: WaterTank; size: TankSize; spec: BubbleSpec }) {
  const { surface, still } = tank;
  const t = useLoop(spec.duration, still, spec.delay);
  const style = useAnimatedStyle(() => {
    const depth = size.height - surface.value;
    const fade = Math.min(1, t.value * 5, (1 - t.value) * 5);
    return {
      opacity: depth > 24 ? fade * 0.55 : 0,
      transform: [
        { translateX: spec.x * size.width + Math.sin(t.value * Math.PI * 4) * spec.size * 0.5 },
        { translateY: size.height - t.value * Math.max(0, depth - spec.size - 4) },
        { scale: 0.6 + t.value * 0.4 },
      ],
    };
  }, [size.height, size.width]);
  return <Animated.View style={[styles.bubble, { width: spec.size, height: spec.size, borderRadius: spec.size / 2 }, style]} />;
}

/** Deep water and bubbles. Render behind the bottle. */
export function WaterBack({ tank }: { tank: WaterTank }) {
  const { size, look } = tank;
  const pace = Math.sqrt(look.scale);
  return (
    <View pointerEvents="none" style={styles.tank} onLayout={tank.onTankLayout}>
      {size ? (
        <>
          <Wave tank={tank} size={size} amp={3.5 * look.scale} wavelength={size.width * 0.85} duration={6800 * pace} reverse color="#2573AD" crest={0.25} />
          <Depth tank={tank} size={size} />
          {look.bubbles.map((spec) => (
            <Bubble key={spec.x} tank={tank} size={size} spec={spec} />
          ))}
        </>
      ) : null}
    </View>
  );
}

/** Near water, the falling drop and its splash. Render over the bottle so it looks submerged. */
export function WaterFront({ tank, dropX }: { tank: WaterTank; /** Where the drop lands. Defaults to the right of a centred bottle. */ dropX?: number }) {
  const { size, look } = tank;
  const pace = Math.sqrt(look.scale);
  const x = dropX ?? (size ? size.width * 0.8 : 0);
  const fastest = Math.max(...look.spray.map((spec) => spec.vy));
  return (
    <View pointerEvents="none" style={styles.tank}>
      {size ? (
        <>
          <Wave tank={tank} size={size} amp={2.8 * look.scale} wavelength={size.width * 1.1} duration={4600 * pace} color="#4DB8FF" opacity={0.2} crest={0.85} />
          <Drop tank={tank} x={x} />
          {look.spray.map((spec) => (
            <Spray key={spec.vx} tank={tank} x={x} spec={spec} life={spec.vy / fastest} />
          ))}
        </>
      ) : null}
    </View>
  );
}

/** Falls in from above the top edge. */
function Drop({ tank, x }: { tank: WaterTank; x: number }) {
  const { drop, surface, look } = tank;
  const width = 12 * look.scale;
  const height = 17 * look.scale;
  const style = useAnimatedStyle(() => {
    const t = drop.value;
    return {
      opacity: t <= 0 || t >= 1 ? 0 : 1,
      transform: [{ translateX: x - width / 2 }, { translateY: t * surface.value - height }, { scaleY: 0.85 + t * 0.35 }],
    };
  }, [x, width, height]);
  return (
    <Animated.View style={[styles.layer, style]}>
      <Svg width={width} height={height} viewBox="0 0 12 17">
        <Path d="M6 0 C6 4.5 12 7 12 11.2 A6 5.8 0 0 1 0 11.2 C0 7 6 4.5 6 0 Z" fill="#8FD3FF" />
        <Path d="M2.6 10.8 C2.5 12.8 3.7 14.3 5.4 14.7" fill="none" stroke="#FFFFFF" strokeOpacity={0.75} strokeWidth={1.1} strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
}

function Spray({ tank, x, spec, life }: { tank: WaterTank; x: number; spec: SpraySpec; /** Share of the splash this droplet stays in the air. */ life: number }) {
  const { splash, surface } = tank;
  const style = useAnimatedStyle(() => {
    const t = splash.value / life;
    const rise = spec.vy * 1.3 * splash.value * (1 - t);
    return {
      opacity: t <= 0 || t >= 1 ? 0 : Math.min(1, (1 - t) * 3),
      transform: [{ translateX: x - spec.size / 2 + spec.vx * splash.value }, { translateY: surface.value - spec.size / 2 - rise }, { scale: 1 - t * 0.4 }],
    };
  }, [x, life]);
  return <Animated.View style={[styles.spray, { width: spec.size, height: spec.size, borderRadius: spec.size / 2 }, style]} />;
}

/** Idle float plus the knock from each pour. */
export function useBottleFloat(tank: WaterTank) {
  const { kick, still, look } = tank;
  const { scale } = look;
  const t = useLoop(5200, still);
  return useAnimatedStyle(() => {
    const sway = Math.sin(t.value * Math.PI * 2);
    return {
      transform: [{ translateY: (sway * 1.6 + kick.value * 4) * scale }, { rotate: `${sway * 1.2 - kick.value * 5}deg` }],
    };
  }, [scale]);
}

/** Follows an animated number in whole steps. Use it in a leaf: every step re-renders the caller. */
export function useSteppedValue(value: SharedValue<number>, step: number): number {
  const [shown, setShown] = useState(0);
  useAnimatedReaction(
    () => Math.round(value.value / step),
    (next, prev) => {
      if (next !== prev) runOnJS(setShown)(next);
    },
    [step],
  );
  return shown * step;
}

/** Counts in step with the water instead of jumping ahead of it. */
export function FillPercent({ level, suffix, style }: { level: SharedValue<number>; suffix: string; style?: StyleProp<TextStyle> }) {
  const shown = useSteppedValue(level, 0.01);
  return (
    <Text style={style}>
      {Math.round(shown * 100)}
      {suffix}
    </Text>
  );
}

const styles = StyleSheet.create({
  // Clips its own water. Left to the card, the overflow would let a browser scroll the card's contents out of view.
  tank: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  layer: { position: 'absolute', left: 0, top: 0 },
  bubble: { position: 'absolute', left: 0, top: 0, borderWidth: 1, borderColor: '#BFE6FF', backgroundColor: 'rgba(191,230,255,0.25)' },
  spray: { position: 'absolute', left: 0, top: 0, backgroundColor: '#A9DDFF' },
});
