import { Capsule, HStack, Image, ProgressView, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  activityBackgroundTint,
  aspectRatio,
  background,
  contentTransition,
  font,
  foregroundStyle,
  frame,
  kerning,
  lineLimit,
  monospacedDigit,
  multilineTextAlignment,
  padding,
  progressViewStyle,
  renderingMode,
  resizable,
  tint,
  widgetAccentedRenderingMode,
} from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';

export type OutdoorRunLiveProps = {
  status: 'active' | 'paused' | 'finished';
  timeLabel: string;
  timerStartMs: number;
  timerPausedMs: number;
  distanceValue: string;
  distanceLabel: string;
  distanceUnit?: string;
  paceUnit?: string;
  paceValue: string;
  avgPaceValue: string;
  caloriesValue: string;
  caloriesLabel: string;
  goalLabel: string;
  goalProgress: number;
  logoUri?: string;
  wordmarkUri?: string;
  detail: string;
  kindLabel?: string;
  heartValue?: string;
};

const OutdoorRunLiveActivity = (props: OutdoorRunLiveProps, environment: LiveActivityEnvironment) => {
  'widget';
  // Everything stays inside this function: the widget runtime only receives this body.
  const paused = props.status === 'paused';
  const finished = props.status === 'finished';
  const dim = environment.isLuminanceReduced === true;
  const lime = dim ? '#E9F5D0' : '#C7FF32';
  const cyan = '#45C8EE';
  const amber = '#FFC277';
  const ink = '#F5F7F6';
  const muted = '#8E9A9B';
  const faint = '#5E6A6B';
  const accent = paused ? amber : lime;
  const glow = paused ? '#3A2A18' : '#1A2A12';
  const hasGoal = props.goalProgress >= 0;
  const goalPct = hasGoal ? Math.round(props.goalProgress * 100) : 0;
  const canTick = !finished && props.timerStartMs > 0;
  const timerStart = new Date(props.timerStartMs);
  const timerEnd = new Date(props.timerStartMs + 24 * 60 * 60 * 1000);
  const pauseAt = paused && props.timerPausedMs > 0 ? new Date(props.timerPausedMs) : undefined;
  const modeLabel = finished ? 'RUN COMPLETE' : paused ? 'PAUSED' : props.kindLabel || 'OUTDOOR RUN';

  const shell = [
    padding({ top: 14, leading: 16, trailing: 16, bottom: 18 }),
    background({ type: 'radialGradient', colors: [glow, '#080C0E'], center: { x: 0.08, y: 0 }, startRadius: 0, endRadius: 210 }),
    background({ type: 'linearGradient', colors: ['#0D1412', '#080C0E', '#0A0E12'], startPoint: { x: 0, y: 0 }, endPoint: { x: 1, y: 1 } }),
    background('#080C0E'),
    activityBackgroundTint('#080C0E'),
  ];

  const Logo = ({ height }: { height: number }) =>
    props.logoUri ? (
      <Image
        uiImage={props.logoUri}
        modifiers={[
          renderingMode('original'),
          widgetAccentedRenderingMode('fullColor'),
          resizable(),
          aspectRatio({ ratio: 1.36, contentMode: 'fit' }),
          frame({ width: height * 1.36, height }),
        ]}
      />
    ) : (
      <Image systemName="figure.run" color={lime} size={height} />
    );

  const Wordmark = () =>
    props.wordmarkUri ? (
      <Image
        uiImage={props.wordmarkUri}
        modifiers={[
          renderingMode('original'),
          widgetAccentedRenderingMode('fullColor'),
          resizable(),
          aspectRatio({ ratio: 3.6, contentMode: 'fit' }),
          frame({ width: 38, height: 10 }),
        ]}
      />
    ) : (
      <Text modifiers={[font({ weight: 'black', size: 12 }), kerning(1.6), foregroundStyle(ink)]}>FLEX</Text>
    );

  const Clock = ({ size, align, maxWidth }: { size: number; align: 'leading' | 'trailing'; maxWidth?: number }) => {
    const mods = [
      font({ weight: 'heavy', size, design: 'rounded' }),
      monospacedDigit(),
      foregroundStyle(paused ? amber : ink),
      multilineTextAlignment(align),
      lineLimit(1),
      ...(maxWidth ? [frame({ maxWidth, alignment: align === 'trailing' ? 'trailing' : 'leading' })] : []),
    ];
    return canTick ? (
      <Text timerInterval={{ lower: timerStart, upper: timerEnd }} countsDown={false} pauseTime={pauseAt} modifiers={mods} />
    ) : (
      <Text modifiers={mods}>{props.timeLabel}</Text>
    );
  };

  const Stat = ({ value, unit }: { value: string; unit: string }) => (
    <HStack alignment="lastTextBaseline" spacing={3}>
      <Text
        modifiers={[
          font({ weight: 'bold', size: 15, design: 'rounded' }),
          monospacedDigit(),
          contentTransition('numericText'),
          foregroundStyle(ink),
          lineLimit(1),
        ]}
      >
        {value}
      </Text>
      {unit ? <Text modifiers={[font({ weight: 'semibold', size: 10 }), foregroundStyle(muted), lineLimit(1)]}>{unit}</Text> : null}
    </HStack>
  );

  const GoalBar = () =>
    hasGoal ? (
      <HStack spacing={8} alignment="center">
        <ProgressView value={props.goalProgress} modifiers={[progressViewStyle('linear'), tint(accent), frame({ height: 3 })]} />
        <Text modifiers={[font({ weight: 'heavy', size: 10 }), monospacedDigit(), foregroundStyle(accent), lineLimit(1)]}>{`${goalPct}%`}</Text>
      </HStack>
    ) : null;

  const Distance = ({ size }: { size: number }) => (
    <HStack alignment="lastTextBaseline" spacing={4}>
      <Text
        modifiers={[
          font({ weight: 'black', size, design: 'rounded' }),
          monospacedDigit(),
          contentTransition('numericText'),
          foregroundStyle(ink),
          lineLimit(1),
        ]}
      >
        {props.distanceValue}
      </Text>
      <Text modifiers={[font({ weight: 'heavy', size: Math.round(size * 0.3) }), kerning(1), foregroundStyle(accent)]}>{(props.distanceUnit ?? 'KM')}</Text>
    </HStack>
  );

  return {
    banner: (
      <VStack alignment="leading" spacing={7} modifiers={shell}>
        <HStack spacing={7}>
          <Logo height={14} />
          <Wordmark />
          <Text modifiers={[font({ weight: 'heavy', size: 10 }), kerning(1.8), foregroundStyle(paused ? amber : muted)]}>{modeLabel}</Text>
          <Spacer />
          {hasGoal ? (
            <Text modifiers={[font({ weight: 'bold', size: 10 }), kerning(1.2), foregroundStyle(faint), lineLimit(1)]}>
              {props.goalLabel.toUpperCase()}
            </Text>
          ) : null}
        </HStack>

        <HStack alignment="lastTextBaseline" spacing={8}>
          <Distance size={36} />
          <Spacer />
          <Clock size={22} align="trailing" maxWidth={120} />
        </HStack>

        <GoalBar />

        <HStack spacing={0}>
          <Stat value={props.paceValue} unit={props.paceUnit ?? '/km'} />
          <Spacer />
          <Stat value={props.avgPaceValue} unit="avg" />
          <Spacer />
          {props.heartValue ? <Stat value={props.heartValue} unit="bpm" /> : <Stat value={props.caloriesValue} unit="kcal" />}
        </HStack>
      </VStack>
    ),
    bannerSmall: (
      <HStack spacing={8} modifiers={[padding({ horizontal: 12, vertical: 10 }), background('#080C0E'), activityBackgroundTint('#080C0E')]}>
        <Logo height={13} />
        <Text modifiers={[font({ weight: 'heavy', size: 15 }), monospacedDigit(), foregroundStyle(ink)]}>{props.distanceLabel}</Text>
        <Spacer />
        <Clock size={15} align="trailing" maxWidth={70} />
      </HStack>
    ),
    compactLeading: (
      <HStack spacing={5} modifiers={[padding({ leading: 2 })]}>
        <Logo height={12} />
        <Text
          modifiers={[
            font({ weight: 'heavy', size: 14, design: 'rounded' }),
            monospacedDigit(),
            contentTransition('numericText'),
            foregroundStyle(paused ? amber : ink),
          ]}
        >
          {props.distanceValue}
        </Text>
      </HStack>
    ),
    compactTrailing: <Clock size={14} align="trailing" maxWidth={54} />,
    minimal: hasGoal ? (
      <ProgressView value={props.goalProgress} modifiers={[progressViewStyle('circular'), tint(accent)]}>
        <Logo height={9} />
      </ProgressView>
    ) : (
      <Logo height={11} />
    ),
    expandedLeading: (
      <HStack spacing={8} modifiers={[padding({ leading: 6, top: 4 })]}>
        <Logo height={18} />
        <VStack alignment="leading" spacing={1}>
          <Text modifiers={[font({ weight: 'black', size: 12 }), kerning(1.4), foregroundStyle(ink)]}>FLEX RUN</Text>
          <Text modifiers={[font({ weight: 'bold', size: 10 }), kerning(1.2), foregroundStyle(paused ? amber : muted)]}>{modeLabel}</Text>
        </VStack>
      </HStack>
    ),
    expandedTrailing: (
      <VStack alignment="trailing" spacing={1} modifiers={[padding({ trailing: 6, top: 4 })]}>
        <Clock size={20} align="trailing" maxWidth={110} />
        <Text modifiers={[font({ weight: 'bold', size: 9 }), kerning(1.4), foregroundStyle(faint)]}>ELAPSED</Text>
      </VStack>
    ),
    expandedBottom: (
      <VStack alignment="leading" spacing={8} modifiers={[padding({ horizontal: 8, top: 2, bottom: 8 })]}>
        <HStack alignment="lastTextBaseline" spacing={8}>
          <Distance size={34} />
          <Spacer />
          <VStack alignment="trailing" spacing={4}>
            <HStack alignment="lastTextBaseline" spacing={3}>
              <Image systemName="speedometer" color={cyan} size={11} />
              <Text modifiers={[font({ weight: 'bold', size: 15, design: 'rounded' }), monospacedDigit(), foregroundStyle(ink)]}>{props.paceValue}</Text>
              <Text modifiers={[font({ weight: 'semibold', size: 10 }), foregroundStyle(muted)]}>{props.paceUnit ?? '/km'}</Text>
            </HStack>
            <HStack alignment="lastTextBaseline" spacing={3}>
              <Image systemName={props.heartValue ? 'heart.fill' : 'flame.fill'} color={props.heartValue ? '#FF5A5F' : amber} size={11} />
              <Text modifiers={[font({ weight: 'bold', size: 15, design: 'rounded' }), monospacedDigit(), foregroundStyle(ink)]}>{props.heartValue ?? props.caloriesValue}</Text>
              <Text modifiers={[font({ weight: 'semibold', size: 10 }), foregroundStyle(muted)]}>{props.heartValue ? 'bpm' : 'kcal'}</Text>
            </HStack>
          </VStack>
        </HStack>
        {hasGoal ? (
          <HStack spacing={8} alignment="center">
            <ProgressView value={props.goalProgress} modifiers={[progressViewStyle('linear'), tint(accent), frame({ height: 3 })]} />
            <Text modifiers={[font({ weight: 'bold', size: 9 }), kerning(1.2), foregroundStyle(faint), lineLimit(1)]}>{props.goalLabel.toUpperCase()}</Text>
            <Text modifiers={[font({ weight: 'heavy', size: 10 }), monospacedDigit(), foregroundStyle(accent)]}>{`${goalPct}%`}</Text>
          </HStack>
        ) : (
          <HStack spacing={6}>
            <Capsule modifiers={[foregroundStyle(accent), frame({ width: 18, height: 3 })]} />
            <Text modifiers={[font({ weight: 'bold', size: 9 }), kerning(1.4), foregroundStyle(faint)]}>{`AVG ${props.avgPaceValue} ${(props.paceUnit ?? '/km').toUpperCase()}`}</Text>
          </HStack>
        )}
      </VStack>
    ),
  };
};

export default createLiveActivity('OutdoorRunLiveActivity', OutdoorRunLiveActivity);
