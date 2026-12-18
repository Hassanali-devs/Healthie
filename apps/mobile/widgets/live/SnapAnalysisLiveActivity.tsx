import { Capsule, HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  activityBackgroundTint,
  aspectRatio,
  background,
  font,
  foregroundStyle,
  frame,
  kerning,
  lineLimit,
  padding,
  renderingMode,
  resizable,
  widgetAccentedRenderingMode,
} from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';

export type SnapAnalysisLiveProps = {
  phase: 'uploading' | 'analyzing' | 'food' | 'not-food' | 'error';
  title: string;
  detail: string;
  logoUri?: string;
  wordmarkUri?: string;
};

const SnapAnalysisLiveActivity = (props: SnapAnalysisLiveProps, environment: LiveActivityEnvironment) => {
  'widget';
  // Everything stays inside this function: the widget runtime only receives this body.
  const busy = props.phase === 'uploading' || props.phase === 'analyzing';
  const ok = props.phase === 'food';
  const bad = props.phase === 'error' || props.phase === 'not-food';
  const dim = environment.isLuminanceReduced === true;
  const lime = dim ? '#E9F5D0' : '#C7FF32';
  const cyan = '#45C8EE';
  const rose = '#FF7A7A';
  const ink = '#F5F7F6';
  const muted = '#8E9A9B';
  const faint = '#5E6A6B';
  const accent = bad ? rose : ok ? cyan : lime;
  const glow = bad ? '#321818' : ok ? '#0E2A32' : '#1A2A12';
  const modeLabel =
    props.phase === 'uploading'
      ? 'UPLOADING'
      : props.phase === 'analyzing'
        ? 'ANALYZING'
        : props.phase === 'food'
          ? 'MEAL READY'
          : props.phase === 'not-food'
            ? 'NOT FOOD'
            : 'ERROR';
  const icon = ok ? 'checkmark.circle.fill' : bad ? 'xmark.circle.fill' : 'camera.fill';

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
          <Text modifiers={[font({ weight: 'heavy', size: 10 }), kerning(1.8), foregroundStyle(busy ? muted : accent)]}>{modeLabel}</Text>
          <Spacer />
          <Text modifiers={[font({ weight: 'bold', size: 10 }), kerning(1.2), foregroundStyle(faint)]}>SNAP</Text>
        </HStack>
        <Text modifiers={[font({ weight: 'black', size: 28, design: 'rounded' }), foregroundStyle(ink), lineLimit(2)]}>
          {props.title || (busy ? 'Reading plate…' : 'Snap')}
        </Text>
        <HStack spacing={6}>
          <Capsule modifiers={[foregroundStyle(accent), frame({ width: 18, height: 3 })]} />
          <Text modifiers={[font({ weight: 'bold', size: 11 }), foregroundStyle(muted), lineLimit(2)]}>
            {props.detail || (busy ? 'Hang tight' : 'Tap to open')}
          </Text>
        </HStack>
      </VStack>
    ),
    bannerSmall: (
      <HStack spacing={8} modifiers={[padding({ horizontal: 12, vertical: 10 }), background('#080C0E'), activityBackgroundTint('#080C0E')]}>
        <Logo height={13} />
        <Text modifiers={[font({ weight: 'heavy', size: 15 }), foregroundStyle(ink), lineLimit(1)]}>{props.title || 'Snap'}</Text>
        <Spacer />
        <Text modifiers={[font({ weight: 'heavy', size: 12 }), kerning(1.2), foregroundStyle(accent)]}>{busy ? '…' : ok ? 'READY' : 'SNAP'}</Text>
      </HStack>
    ),
    compactLeading: (
      <HStack spacing={5} modifiers={[padding({ leading: 2 })]}>
        <Logo height={12} />
      </HStack>
    ),
    compactTrailing: <Text modifiers={[font({ weight: 'heavy', size: 13 }), foregroundStyle(accent)]}>{busy ? '…' : ok ? 'OK' : 'Snap'}</Text>,
    minimal: <Logo height={11} />,
    expandedLeading: (
      <HStack spacing={8} modifiers={[padding({ leading: 6, top: 4 })]}>
        <Logo height={18} />
        <VStack alignment="leading" spacing={1}>
          <Text modifiers={[font({ weight: 'black', size: 12 }), kerning(1.4), foregroundStyle(ink)]}>FLEX SNAP</Text>
          <Text modifiers={[font({ weight: 'bold', size: 10 }), kerning(1.2), foregroundStyle(accent)]}>{modeLabel}</Text>
        </VStack>
      </HStack>
    ),
    expandedTrailing: (
      <VStack alignment="trailing" spacing={1} modifiers={[padding({ trailing: 6, top: 4 })]}>
        <Image systemName={icon} color={accent} size={20} />
        <Text modifiers={[font({ weight: 'bold', size: 9 }), kerning(1.4), foregroundStyle(faint)]}>{busy ? 'BUSY' : ok ? 'READY' : 'OPEN'}</Text>
      </VStack>
    ),
    expandedBottom: (
      <VStack alignment="leading" spacing={4} modifiers={[padding({ horizontal: 8, top: 2, bottom: 8 })]}>
        <Text modifiers={[font({ weight: 'black', size: 20, design: 'rounded' }), foregroundStyle(ink), lineLimit(2)]}>{props.title || 'Snap'}</Text>
        <Text modifiers={[font({ weight: 'bold', size: 11 }), foregroundStyle(muted), lineLimit(2)]}>{props.detail || 'Tap to review'}</Text>
      </VStack>
    ),
  };
};

export default createLiveActivity('SnapAnalysisLiveActivity', SnapAnalysisLiveActivity);
