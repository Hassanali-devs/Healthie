import { Capsule, HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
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
  padding,
  renderingMode,
  resizable,
  widgetAccentedRenderingMode,
} from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';

export type WorkoutSessionLiveProps = {
  sessionId: string;
  label: string;
  exerciseName: string;
  setLabel: string;
  mode: 'working' | 'resting' | 'done';
  elapsedLabel: string;
  restLabel: string;
  detail: string;
  logoUri?: string;
  wordmarkUri?: string;
};

const WorkoutSessionLiveActivity = (props: WorkoutSessionLiveProps, environment: LiveActivityEnvironment) => {
  'widget';
  // Everything stays inside this function: the widget runtime only receives this body.
  const resting = props.mode === 'resting';
  const done = props.mode === 'done';
  const dim = environment.isLuminanceReduced === true;
  const lime = dim ? '#E9F5D0' : '#C7FF32';
  const cyan = '#45C8EE';
  const amber = '#FFC277';
  const ink = '#F5F7F6';
  const muted = '#8E9A9B';
  const faint = '#5E6A6B';
  const accent = resting ? amber : done ? cyan : lime;
  const glow = resting ? '#3A2A18' : done ? '#0E2A32' : '#1A2A12';
  const modeLabel = done ? 'WORKOUT DONE' : resting ? 'REST' : 'WORKOUT';
  const hero = done ? 'Done' : resting ? props.restLabel || '0:00' : props.exerciseName || 'Workout';
  const focus = done ? props.detail || props.label : resting ? props.exerciseName : props.setLabel;
  const icon = done ? 'checkmark.circle.fill' : resting ? 'timer' : 'dumbbell.fill';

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
      <Image systemName={icon} color={accent} size={height} />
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

  return {
    banner: (
      <VStack alignment="leading" spacing={7} modifiers={shell}>
        <HStack spacing={7}>
          <Logo height={14} />
          <Wordmark />
          <Text modifiers={[font({ weight: 'heavy', size: 10 }), kerning(1.8), foregroundStyle(resting ? amber : muted)]}>{modeLabel}</Text>
          <Spacer />
          <Text modifiers={[font({ weight: 'bold', size: 10 }), kerning(1.2), foregroundStyle(faint), lineLimit(1)]}>
            {(props.label || 'SESSION').toUpperCase()}
          </Text>
        </HStack>

        <HStack alignment="lastTextBaseline" spacing={8}>
          <Text
            modifiers={[
              font({ weight: 'black', size: resting ? 36 : 28, design: 'rounded' }),
              monospacedDigit(),
              contentTransition('numericText'),
              foregroundStyle(resting ? amber : ink),
              lineLimit(1),
            ]}
          >
            {hero}
          </Text>
          <Spacer />
          <Text modifiers={[font({ weight: 'heavy', size: 18, design: 'rounded' }), monospacedDigit(), foregroundStyle(ink), lineLimit(1)]}>
            {resting ? props.elapsedLabel : props.setLabel}
          </Text>
        </HStack>

        <HStack spacing={6}>
          <Capsule modifiers={[foregroundStyle(accent), frame({ width: 18, height: 3 })]} />
          <Text modifiers={[font({ weight: 'bold', size: 11 }), foregroundStyle(muted), lineLimit(1)]}>
            {focus}
            {!resting && props.elapsedLabel ? ` · ${props.elapsedLabel}` : ''}
          </Text>
        </HStack>
      </VStack>
    ),
    bannerSmall: (
      <HStack spacing={8} modifiers={[padding({ horizontal: 12, vertical: 10 }), background('#080C0E'), activityBackgroundTint('#080C0E')]}>
        <Logo height={13} />
        <Text modifiers={[font({ weight: 'heavy', size: 15 }), foregroundStyle(ink), lineLimit(1)]}>
          {resting ? props.restLabel : props.exerciseName}
        </Text>
        <Spacer />
        <Text modifiers={[font({ weight: 'heavy', size: 14 }), monospacedDigit(), foregroundStyle(resting ? amber : ink)]}>
          {resting ? 'REST' : props.setLabel}
        </Text>
      </HStack>
    ),
    compactLeading: (
      <HStack spacing={5} modifiers={[padding({ leading: 2 })]}>
        <Logo height={12} />
      </HStack>
    ),
    compactTrailing: (
      <Text modifiers={[font({ weight: 'heavy', size: 14 }), monospacedDigit(), foregroundStyle(resting ? amber : ink)]}>
        {resting ? props.restLabel : done ? 'Done' : props.elapsedLabel || props.setLabel}
      </Text>
    ),
    minimal: <Logo height={11} />,
    expandedLeading: (
      <HStack spacing={8} modifiers={[padding({ leading: 6, top: 4 })]}>
        <Logo height={18} />
        <VStack alignment="leading" spacing={1}>
          <Text modifiers={[font({ weight: 'black', size: 12 }), kerning(1.4), foregroundStyle(ink)]}>FLEX TRAIN</Text>
          <Text modifiers={[font({ weight: 'bold', size: 10 }), kerning(1.2), foregroundStyle(resting ? amber : muted)]}>{modeLabel}</Text>
        </VStack>
      </HStack>
    ),
    expandedTrailing: (
      <VStack alignment="trailing" spacing={1} modifiers={[padding({ trailing: 6, top: 4 })]}>
        <Text modifiers={[font({ weight: 'heavy', size: 20 }), monospacedDigit(), foregroundStyle(resting ? amber : ink)]}>
          {resting ? props.restLabel : props.elapsedLabel}
        </Text>
        <Text modifiers={[font({ weight: 'bold', size: 9 }), kerning(1.4), foregroundStyle(faint)]}>{resting ? 'REMAINING' : 'ELAPSED'}</Text>
      </VStack>
    ),
    expandedBottom: (
      <VStack alignment="leading" spacing={6} modifiers={[padding({ horizontal: 8, top: 2, bottom: 8 })]}>
        <Text modifiers={[font({ weight: 'black', size: 22, design: 'rounded' }), foregroundStyle(ink), lineLimit(1)]}>
          {props.exerciseName || 'Workout'}
        </Text>
        <HStack spacing={6}>
          <Text modifiers={[font({ weight: 'heavy', size: 12 }), monospacedDigit(), foregroundStyle(accent)]}>{props.setLabel}</Text>
          <Text modifiers={[font({ weight: 'bold', size: 11 }), foregroundStyle(muted), lineLimit(1)]}>{props.detail || props.label}</Text>
        </HStack>
      </VStack>
    ),
  };
};

export default createLiveActivity('WorkoutSessionLiveActivity', WorkoutSessionLiveActivity);
