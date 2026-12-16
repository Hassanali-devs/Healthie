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

type SnapWidgetProps = {
  subtitle?: string;
};

/**
 * One-tap Snap launcher — opens the camera flow immediately.
 * Keep all constants inside the widget body (isolated widget runtime).
 */
const SnapWidget = (_props: SnapWidgetProps, environment: WidgetEnvironment) => {
  'widget';
  const lime = '#C7FF32';
  const ink = '#000000';
  const mutedOnLime = 'rgba(10,10,10,0.62)';
  const family = environment.widgetFamily ?? 'systemSmall';
  const isAccessory =
    family === 'accessoryCircular' ||
    family === 'accessoryRectangular' ||
    family === 'accessoryInline';

  if (family === 'accessoryCircular') {
    return (
      <VStack
        alignment="center"
        modifiers={[
          containerBackground(lime, 'widget'),
          widgetURL('flex:///snap'),
          padding({ all: 4 }),
        ]}
      >
        <Image systemName="camera.fill" size={22} color={ink} />
      </VStack>
    );
  }

  if (family === 'accessoryInline') {
    return (
      <HStack
        spacing={4}
        modifiers={[containerBackground(lime, 'widget'), widgetURL('flex:///snap')]}
      >
        <Image systemName="camera.fill" size={12} color={ink} />
        <Text modifiers={[font({ weight: 'bold', size: 12 }), foregroundStyle(ink)]}>Snap</Text>
      </HStack>
    );
  }

  if (isAccessory) {
    return (
      <HStack
        spacing={8}
        alignment="center"
        modifiers={[
          containerBackground(lime, 'widget'),
          widgetURL('flex:///snap'),
          padding({ horizontal: 10, vertical: 6 }),
        ]}
      >
        <Image systemName="camera.fill" size={16} color={ink} />
        <Text modifiers={[font({ weight: 'bold', size: 13 }), foregroundStyle(ink)]}>Snap</Text>
      </HStack>
    );
  }

  return (
    <VStack
      alignment="leading"
      spacing={6}
      modifiers={[
        containerBackground(lime, 'widget'),
        widgetURL('flex:///snap'),
        padding({ all: 14 }),
        frame({ maxWidth: Number.POSITIVE_INFINITY, maxHeight: Number.POSITIVE_INFINITY, alignment: 'topLeading' }),
      ]}
    >
      <HStack spacing={8} alignment="center">
        <Image systemName="camera.fill" size={18} color={ink} />
        <Text modifiers={[font({ weight: 'heavy', size: 11 }), foregroundStyle(mutedOnLime)]}>
          FLEX
        </Text>
      </HStack>
      <Spacer />
      <Text modifiers={[font({ weight: 'heavy', size: 22 }), foregroundStyle(ink)]}>Snap</Text>
      <Text modifiers={[font({ weight: 'medium', size: 13 }), foregroundStyle(mutedOnLime)]}>
        Tap to log a meal
      </Text>
    </VStack>
  );
};

export default createWidget('SnapWidget', SnapWidget, {
  subtitle: 'Tap to open camera',
});
