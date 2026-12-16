import { Gauge, HStack, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  containerBackground,
  font,
  foregroundStyle,
  frame,
  gaugeStyle,
  padding,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

export type FuelWidgetProps = {
  kcalLabel: string;
  proteinLabel: string;
  carbsLabel: string;
  fatLabel: string;
  waterLabel: string;
  progress: number;
  hideCalories: boolean;
  mealsLogged: number;
};

const FuelWidget = (props: FuelWidgetProps, environment: WidgetEnvironment) => {
  'widget';
  const lime = '#C7FF32';
  const card = '#1A1A1A';
  const ink = '#FFFFFF';
  const muted = '#A0A0A0';
  const family = environment.widgetFamily ?? 'systemSmall';
  const progress = Math.max(0, Math.min(1, props.progress || 0));

  if (family === 'systemSmall') {
    return (
      <VStack
        alignment="center"
        spacing={6}
        modifiers={[
          containerBackground(card, 'widget'),
          widgetURL('flex:///snap'),
          padding({ all: 12 }),
          frame({ maxWidth: Number.POSITIVE_INFINITY, maxHeight: Number.POSITIVE_INFINITY, alignment: 'center' }),
        ]}
      >
        <Gauge
          value={progress}
          min={0}
          max={1}
          modifiers={[gaugeStyle('circularCapacity'), frame({ width: 56, height: 56 }), foregroundStyle(lime)]}
          currentValueLabel={
            <Text modifiers={[font({ weight: 'heavy', size: 11 }), foregroundStyle(ink)]}>
              {props.hideCalories ? `${props.mealsLogged}` : props.kcalLabel.split(' ')[0] ?? '—'}
            </Text>
          }
        />
        <Text modifiers={[font({ weight: 'heavy', size: 12 }), foregroundStyle(ink)]}>
          {props.hideCalories ? 'Meals' : 'Fuel'}
        </Text>
        <Text modifiers={[font({ weight: 'medium', size: 11 }), foregroundStyle(muted)]}>
          {props.waterLabel}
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
        widgetURL('flex:///snap'),
        padding({ all: 16 }),
        frame({ maxWidth: Number.POSITIVE_INFINITY, maxHeight: Number.POSITIVE_INFINITY, alignment: 'topLeading' }),
      ]}
    >
      <HStack spacing={10} alignment="center">
        <Text modifiers={[font({ weight: 'heavy', size: 11 }), foregroundStyle(lime)]}>FUEL</Text>
        <Spacer />
        <Text modifiers={[font({ weight: 'semibold', size: 12 }), foregroundStyle(muted)]}>
          Tap to Snap
        </Text>
      </HStack>
      <HStack spacing={14} alignment="center">
        <Gauge
          value={progress}
          min={0}
          max={1}
          modifiers={[gaugeStyle('circularCapacity'), frame({ width: 64, height: 64 }), foregroundStyle(lime)]}
          currentValueLabel={
            <Text modifiers={[font({ weight: 'heavy', size: 12 }), foregroundStyle(ink)]}>
              {props.hideCalories ? `${props.mealsLogged}` : props.kcalLabel.split('/')[0]?.trim() ?? '—'}
            </Text>
          }
        />
        <VStack alignment="leading" spacing={4}>
          <Text modifiers={[font({ weight: 'heavy', size: 18 }), foregroundStyle(ink)]}>
            {props.hideCalories ? `${props.mealsLogged} meals` : props.kcalLabel}
          </Text>
          <Text modifiers={[font({ weight: 'medium', size: 12 }), foregroundStyle(muted)]}>
            {props.proteinLabel} · {props.carbsLabel} · {props.fatLabel}
          </Text>
          <Text modifiers={[font({ weight: 'semibold', size: 12 }), foregroundStyle(lime)]}>
            {props.waterLabel}
          </Text>
        </VStack>
      </HStack>
    </VStack>
  );
};

export default createWidget('FuelWidget', FuelWidget, {
  kcalLabel: '— kcal',
  proteinLabel: 'P —',
  carbsLabel: 'C —',
  fatLabel: 'F —',
  waterLabel: '0.0 L water',
  progress: 0,
  hideCalories: false,
  mealsLogged: 0,
});
