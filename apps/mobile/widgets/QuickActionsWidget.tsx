import { HStack, Image, Link, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  background,
  containerBackground,
  cornerRadius,
  font,
  foregroundStyle,
  frame,
  padding,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

type QuickActionsWidgetProps = {
  greeting: string;
};

/**
 * Medium shortcut strip. Primary tap opens Snap; Links cover Coach / Water / Train.
 */
const QuickActionsWidget = (props: QuickActionsWidgetProps, _environment: WidgetEnvironment) => {
  'widget';
  const lime = '#C7FF32';
  const black = '#000000';
  const card = '#1A1A1A';
  const ink = '#FFFFFF';
  const muted = '#A0A0A0';
  const chip = '#242424';

  return (
    <VStack
      alignment="leading"
      spacing={10}
      modifiers={[
        containerBackground(card, 'widget'),
        widgetURL('flex:///snap'),
        padding({ all: 14 }),
        frame({ maxWidth: Number.POSITIVE_INFINITY, maxHeight: Number.POSITIVE_INFINITY, alignment: 'topLeading' }),
      ]}
    >
      <HStack spacing={8} alignment="center">
        <Text modifiers={[font({ weight: 'heavy', size: 11 }), foregroundStyle(lime)]}>FLEX</Text>
        <Spacer />
        <Text modifiers={[font({ weight: 'medium', size: 12 }), foregroundStyle(muted)]}>
          {props.greeting || 'Quick actions'}
        </Text>
      </HStack>

      <HStack spacing={8} alignment="center">
        <VStack
          alignment="center"
          spacing={4}
          modifiers={[
            background(lime),
            cornerRadius(16),
            padding({ horizontal: 10, vertical: 10 }),
            frame({ maxWidth: Number.POSITIVE_INFINITY }),
          ]}
        >
          <Image systemName="camera.fill" size={18} color={black} />
          <Text modifiers={[font({ weight: 'heavy', size: 12 }), foregroundStyle(black)]}>Snap</Text>
        </VStack>

        <Link destination="flex:///coach">
          <VStack
            alignment="center"
            spacing={4}
            modifiers={[
              background(chip),
              cornerRadius(16),
              padding({ horizontal: 10, vertical: 10 }),
              frame({ maxWidth: Number.POSITIVE_INFINITY }),
            ]}
          >
            <Image systemName="bubble.left.and.bubble.right.fill" size={18} color={lime} />
            <Text modifiers={[font({ weight: 'heavy', size: 12 }), foregroundStyle(ink)]}>Coach</Text>
          </VStack>
        </Link>

        <Link destination="flex:///nutrition/water">
          <VStack
            alignment="center"
            spacing={4}
            modifiers={[
              background(chip),
              cornerRadius(16),
              padding({ horizontal: 10, vertical: 10 }),
              frame({ maxWidth: Number.POSITIVE_INFINITY }),
            ]}
          >
            <Image systemName="drop.fill" size={18} color={lime} />
            <Text modifiers={[font({ weight: 'heavy', size: 12 }), foregroundStyle(ink)]}>Water</Text>
          </VStack>
        </Link>

        <Link destination="flex:///train">
          <VStack
            alignment="center"
            spacing={4}
            modifiers={[
              background(chip),
              cornerRadius(16),
              padding({ horizontal: 10, vertical: 10 }),
              frame({ maxWidth: Number.POSITIVE_INFINITY }),
            ]}
          >
            <Image systemName="figure.run" size={18} color={lime} />
            <Text modifiers={[font({ weight: 'heavy', size: 12 }), foregroundStyle(ink)]}>Train</Text>
          </VStack>
        </Link>
      </HStack>
    </VStack>
  );
};

export default createWidget('QuickActionsWidget', QuickActionsWidget, {
  greeting: 'Train. Fuel. Recover.',
});
