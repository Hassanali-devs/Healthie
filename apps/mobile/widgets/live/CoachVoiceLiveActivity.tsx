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

export type CoachVoiceLiveProps = {
  title: string;
  durationLabel: string;
  detail: string;
  logoUri?: string;
  wordmarkUri?: string;
};

const CoachVoiceLiveActivity = (props: CoachVoiceLiveProps, environment: LiveActivityEnvironment) => {
  'widget';
  // Everything stays inside this function: the widget runtime only receives this body.
  const dim = environment.isLuminanceReduced === true;
  const rose = dim ? '#FFB0B0' : '#FF7A7A';
  const ink = '#F5F7F6';
  const muted = '#8E9A9B';
  const faint = '#5E6A6B';
  const modeLabel = 'RECORDING';

  const shell = [
    padding({ top: 14, leading: 16, trailing: 16, bottom: 18 }),
    background({ type: 'radialGradient', colors: ['#321818', '#080C0E'], center: { x: 0.08, y: 0 }, startRadius: 0, endRadius: 210 }),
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
      <Image systemName="mic.fill" color={rose} size={height} />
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
          <Text modifiers={[font({ weight: 'heavy', size: 10 }), kerning(1.8), foregroundStyle(rose)]}>{modeLabel}</Text>
          <Spacer />
          <Text modifiers={[font({ weight: 'bold', size: 10 }), kerning(1.2), foregroundStyle(faint)]}>COACH</Text>
        </HStack>
        <HStack alignment="lastTextBaseline" spacing={8}>
          <Text
            modifiers={[
              font({ weight: 'black', size: 36, design: 'rounded' }),
              monospacedDigit(),
              contentTransition('numericText'),
              foregroundStyle(ink),
              lineLimit(1),
            ]}
          >
            {props.durationLabel || '0:00'}
          </Text>
          <Spacer />
          <Image systemName="mic.fill" color={rose} size={22} />
        </HStack>
        <HStack spacing={6}>
          <Capsule modifiers={[foregroundStyle(rose), frame({ width: 18, height: 3 })]} />
          <Text modifiers={[font({ weight: 'bold', size: 11 }), foregroundStyle(muted), lineLimit(1)]}>{props.detail || props.title || 'Hold to talk'}</Text>
        </HStack>
      </VStack>
    ),
    bannerSmall: (
      <HStack spacing={8} modifiers={[padding({ horizontal: 12, vertical: 10 }), background('#080C0E'), activityBackgroundTint('#080C0E')]}>
        <Logo height={13} />
        <Text modifiers={[font({ weight: 'heavy', size: 15 }), foregroundStyle(ink)]}>Coach</Text>
        <Spacer />
        <Text modifiers={[font({ weight: 'heavy', size: 15 }), monospacedDigit(), foregroundStyle(rose)]}>{props.durationLabel || '0:00'}</Text>
      </HStack>
    ),
    compactLeading: (
      <HStack spacing={5} modifiers={[padding({ leading: 2 })]}>
        <Logo height={12} />
      </HStack>
    ),
    compactTrailing: <Text modifiers={[font({ weight: 'heavy', size: 14 }), monospacedDigit(), foregroundStyle(rose)]}>{props.durationLabel || '0:00'}</Text>,
    minimal: <Logo height={11} />,
    expandedLeading: (
      <HStack spacing={8} modifiers={[padding({ leading: 6, top: 4 })]}>
        <Logo height={18} />
        <VStack alignment="leading" spacing={1}>
          <Text modifiers={[font({ weight: 'black', size: 12 }), kerning(1.4), foregroundStyle(ink)]}>FLEX COACH</Text>
          <Text modifiers={[font({ weight: 'bold', size: 10 }), kerning(1.2), foregroundStyle(rose)]}>{modeLabel}</Text>
        </VStack>
      </HStack>
    ),
    expandedTrailing: (
      <VStack alignment="trailing" spacing={1} modifiers={[padding({ trailing: 6, top: 4 })]}>
        <Text modifiers={[font({ weight: 'heavy', size: 20 }), monospacedDigit(), foregroundStyle(ink)]}>{props.durationLabel || '0:00'}</Text>
        <Text modifiers={[font({ weight: 'bold', size: 9 }), kerning(1.4), foregroundStyle(faint)]}>ELAPSED</Text>
      </VStack>
    ),
    expandedBottom: (
      <VStack alignment="leading" spacing={4} modifiers={[padding({ horizontal: 8, top: 2, bottom: 8 })]}>
        <Text modifiers={[font({ weight: 'black', size: 20, design: 'rounded' }), foregroundStyle(ink)]}>{props.title || 'Recording'}</Text>
        <Text modifiers={[font({ weight: 'bold', size: 11 }), foregroundStyle(muted)]}>{props.detail || 'Hold to talk'}</Text>
      </VStack>
    ),
  };
};

export default createLiveActivity('CoachVoiceLiveActivity', CoachVoiceLiveActivity);
