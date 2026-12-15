import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { PressScale } from '../motion';
import { useTheme } from '../theme';
import { useStageMetrics } from './metrics';

/** Headline-sized text entry on a single lime rule — the answer becomes part of the composition. */
export function BigInput({
  value,
  onChangeText,
  label,
  placeholder,
  suggestions,
  multiline,
  ...input
}: Pick<
  TextInputProps,
  | 'autoFocus'
  | 'autoCapitalize'
  | 'autoComplete'
  | 'autoCorrect'
  | 'keyboardType'
  | 'maxLength'
  | 'returnKeyType'
  | 'onSubmitEditing'
  | 'textContentType'
  | 'secureTextEntry'
  | 'passwordRules'
> & {
  value: string;
  onChangeText: (value: string) => void;
  label: string;
  placeholder?: string;
  suggestions?: string[];
  multiline?: boolean;
}) {
  const theme = useTheme();
  const { compact, dual } = useStageMetrics();
  const [focused, setFocused] = useState(false);
  const glow = useSharedValue(0);
  const size = multiline ? 20 : dual ? 38 : compact ? 28 : 32;

  useEffect(() => {
    glow.value = withTiming(focused || value ? 1 : 0, { duration: 220 });
  }, [focused, value, glow]);

  const rule = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(glow.value, [0, 1], ['rgba(255,255,255,0.28)', theme.primary]),
    transform: [{ scaleY: 1 + glow.value }],
  }));

  return (
    <View>
      <TextInput
        {...input}
        value={value}
        onChangeText={onChangeText}
        accessibilityLabel={label}
        placeholder={placeholder}
        placeholderTextColor="rgba(255,255,255,0.3)"
        selectionColor={theme.primary}
        cursorColor={theme.primary}
        multiline={multiline}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          styles.input,
          { fontSize: size, fontWeight: multiline ? '600' : '800', letterSpacing: multiline ? 0 : -size * 0.03 },
          multiline ? styles.multiline : { minHeight: Math.round(size * 1.6) },
        ]}
      />
      <Animated.View style={[styles.rule, rule]} />
      {suggestions?.length ? (
        <View style={styles.suggestions}>
          {suggestions.map((suggestion) => {
            const on = value.trim().toLowerCase() === suggestion.toLowerCase();
            return (
              <PressScale
                key={suggestion}
                accessibilityRole="button"
                accessibilityLabel={`Use “${suggestion}”`}
                accessibilityState={{ selected: on }}
                onPress={() => onChangeText(suggestion)}
                scaleTo={0.94}
                style={[styles.suggestion, on ? { backgroundColor: theme.primary, borderColor: theme.primary } : null]}
              >
                <Text style={[styles.suggestionText, on ? { color: theme.onPrimary } : null]}>{suggestion}</Text>
              </PressScale>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  input: { color: '#FFFFFF', paddingVertical: 6, paddingHorizontal: 0 },
  multiline: { minHeight: 96, maxHeight: 180, textAlignVertical: 'top', lineHeight: 27 },
  rule: { height: 1, borderRadius: 1 },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  suggestion: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  suggestionText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
});
