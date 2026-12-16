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

export type TodayWidgetProps = {
  mode: 'training' | 'rest' | 'resume' | 'empty';
  title: string;
  detail: string;
  weekProgress: string;
  deepLink: string;
};

const TodayWidget = (props: TodayWidgetProps, environment: WidgetEnvironment) => {
  'widget';
  const lime = '#C7FF32';
  const black = '#000000';
  const card = '#1A1A1A';
  const ink = '#FFFFFF';
  const muted = '#A0A0A0';
  const accent = props.mode === 'training' || props.mode === 'resume';
  const bg = accent ? lime : card;
  const titleColor = accent ? black : ink;
  const detailColor = accent ? 'rgba(10,10,10,0.62)' : muted;
  const eyebrow =
    props.mode === 'resume'
      ? 'IN PROGRESS'
      : props.mode === 'rest'
        ? 'REST DAY'
        : props.mode === 'training'
          ? "TODAY'S PLAN"
          : 'FLEX';
  const family = environment.widgetFamily ?? 'systemSmall';
  const href = props.deepLink || 'flex:///';

  if (family === 'systemSmall') {
    return (
      <VStack
        alignment="leading"
        spacing={4}
        modifiers={[
          containerBackground(bg, 'widget'),
          widgetURL(href),
          padding({ all: 14 }),
          frame({ maxWidth: Number.POSITIVE_INFINITY, maxHeight: Number.POSITIVE_INFINITY, alignment: 'topLeading' }),
        ]}
      >
        <Text modifiers={[font({ weight: 'heavy', size: 10 }), foregroundStyle(accent ? 'rgba(10,10,10,0.55)' : lime)]}>
          {eyebrow}
        </Text>
        <Spacer />
        <Text modifiers={[font({ weight: 'heavy', size: 16 }), foregroundStyle(titleColor)]}>
          {props.title}
        </Text>
        {props.weekProgress ? (
          <Text modifiers={[font({ weight: 'semibold', size: 11 }), foregroundStyle(detailColor)]}>
            {props.weekProgress}
          </Text>
        ) : null}
      </VStack>
    );
  }

  return (
    <VStack
      alignment="leading"
      spacing={6}
      modifiers={[
        containerBackground(bg, 'widget'),
        widgetURL(href),
        padding({ all: 16 }),
        frame({ maxWidth: Number.POSITIVE_INFINITY, maxHeight: Number.POSITIVE_INFINITY, alignment: 'topLeading' }),
      ]}
    >
      <HStack spacing={8} alignment="center">
        <Image
          systemName={props.mode === 'resume' ? 'play.fill' : props.mode === 'rest' ? 'moon.zzz.fill' : 'figure.strengthtraining.traditional'}
          size={14}
          color={accent ? black : lime}
        />
        <Text modifiers={[font({ weight: 'heavy', size: 11 }), foregroundStyle(accent ? 'rgba(10,10,10,0.55)' : lime)]}>
          {eyebrow}
        </Text>
        <Spacer />
        {props.weekProgress ? (
          <Text modifiers={[font({ weight: 'bold', size: 12 }), foregroundStyle(detailColor)]}>
            {props.weekProgress}
          </Text>
        ) : null}
      </HStack>
      <Spacer />
      <Text modifiers={[font({ weight: 'heavy', size: 22 }), foregroundStyle(titleColor)]}>
        {props.title}
      </Text>
      <Text modifiers={[font({ weight: 'medium', size: 13 }), foregroundStyle(detailColor)]}>
        {props.detail}
      </Text>
    </VStack>
  );
};

export default createWidget('TodayWidget', TodayWidget, {
  mode: 'empty',
  title: 'Open FLEX',
  detail: 'Your plan will show here after you sign in.',
  weekProgress: '',
  deepLink: 'flex:///',
});
