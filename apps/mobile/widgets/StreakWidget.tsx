import { HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  containerBackground,
  font,
  foregroundStyle,
  frame,
  padding,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

export type StreakWidgetProps = {
  current: number;
  longest: number;
  level: number;
  xp: number;
  paused: boolean;
  weekSessions: string;
};

const StreakWidget = (props: StreakWidgetProps, environment: WidgetEnvironment) => {
  'widget';
  const lime = '#C7FF32';
  const card = '#1A1A1A';
  const ink = '#FFFFFF';
  const muted = '#A0A0A0';
  const family = environment.widgetFamily ?? 'systemSmall';
  const label = props.paused ? 'Paused' : props.current === 1 ? 'day' : 'days';

  if (family === 'systemSmall') {
    return (
      <VStack
        alignment="leading"
        spacing={4}
        modifiers={[
          containerBackground(card, 'widget'),
          widgetURL('flex:///progress'),
          padding({ all: 14 }),
          frame({ maxWidth: Number.POSITIVE_INFINITY, maxHeight: Number.POSITIVE_INFINITY, alignment: 'topLeading' }),
        ]}
      >
        <HStack spacing={6} alignment="center">
          <Image systemName="flame.fill" size={14} color={lime} />
          <Text modifiers={[font({ weight: 'heavy', size: 10 }), foregroundStyle(lime)]}>STREAK</Text>
        </HStack>
        <Spacer />
        <Text modifiers={[font({ weight: 'heavy', size: 28 }), foregroundStyle(ink)]}>
          {props.current}
        </Text>
        <Text modifiers={[font({ weight: 'medium', size: 12 }), foregroundStyle(muted)]}>
          {label}
        </Text>
      </VStack>
    );
  }

  return (
    <VStack
      alignment="leading"
      spacing={8}
      modifiers={[
        containerBackground(card, 'widget'),
        widgetURL('flex:///progress'),
        padding({ all: 16 }),
        frame({ maxWidth: Number.POSITIVE_INFINITY, maxHeight: Number.POSITIVE_INFINITY, alignment: 'topLeading' }),
      ]}
    >
      <HStack spacing={8} alignment="center">
        <Image systemName="flame.fill" size={16} color={lime} />
        <Text modifiers={[font({ weight: 'heavy', size: 11 }), foregroundStyle(lime)]}>STREAK</Text>
        <Spacer />
        <Text modifiers={[font({ weight: 'bold', size: 12 }), foregroundStyle(muted)]}>
          Lv {props.level}
        </Text>
      </HStack>
      <HStack spacing={16} alignment="bottom">
        <VStack alignment="leading" spacing={2}>
          <Text modifiers={[font({ weight: 'heavy', size: 36 }), foregroundStyle(ink)]}>
            {props.current}
          </Text>
          <Text modifiers={[font({ weight: 'medium', size: 13 }), foregroundStyle(muted)]}>
            {label} · best {props.longest}
          </Text>
        </VStack>
        <Spacer />
        <VStack alignment="trailing" spacing={4}>
          <Text modifiers={[font({ weight: 'semibold', size: 13 }), foregroundStyle(ink)]}>
            {props.xp} XP
          </Text>
          <Text modifiers={[font({ weight: 'medium', size: 12 }), foregroundStyle(muted)]}>
            {props.weekSessions}
          </Text>
        </VStack>
      </HStack>
    </VStack>
  );
};

export default createWidget('StreakWidget', StreakWidget, {
  current: 0,
  longest: 0,
  level: 1,
  xp: 0,
  paused: false,
  weekSessions: '0 sessions this week',
});
