import { useId, useRef, useState } from 'react';
import {
  InputAccessoryView,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextStyle,
} from 'react-native';
import { parseTypedNumber, snapTyped } from './cinematic/typedNumber';
import { useTheme } from './theme';

type TypedValueProps = {
  value: number;
  onCommit: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  decimals?: number;
  display?: string;
  unit?: string;
  disabled?: boolean;
  accessibilityLabel: string;
  textStyle?: StyleProp<TextStyle>;
  unitStyle?: StyleProp<TextStyle>;
};

/** Tap the shown number to type it. Plus and minus stay on the parent. */
export function TypedValue({
  value,
  onCommit,
  min,
  max,
  step,
  decimals = 0,
  display,
  unit,
  disabled,
  accessibilityLabel,
  textStyle,
  unitStyle,
}: TypedValueProps) {
  const theme = useTheme();
  const accessoryId = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [draft, setDraft] = useState<string | null>(null);
  const draftRef = useRef<string | null>(null);
  const shown = display ?? value.toFixed(decimals);
  const editing = draft !== null;
  // A browser input is about 150 px wide whatever it holds, which pushed the + button off the card.
  const webWidth = Platform.OS === 'web' ? { width: `${Math.max(3, (draft ?? shown).length + 1)}ch` as never } : null;

  function commit(text: string | null) {
    const raw = text ?? draftRef.current;
    setDraft(null);
    draftRef.current = null;
    if (raw == null || !raw.trim()) return;
    const parsed = parseTypedNumber(raw);
    if (parsed == null) return;
    const next = step ? snapTyped(parsed, min, max, step) : Math.min(max, Math.max(min, parsed));
    if (next === value) return;
    onCommit(next);
  }

  return (
    <View style={styles.wrap}>
      <TextInput
        value={editing ? draft : shown}
        editable={!disabled}
        onChangeText={(text) => {
          draftRef.current = text;
          setDraft(text);
        }}
        onFocus={() => {
          const seed = /^-?\d+([.,]\d+)?$/.test(shown) ? shown : value.toFixed(decimals);
          draftRef.current = seed;
          setDraft(seed);
        }}
        onBlur={() => commit(draftRef.current)}
        onSubmitEditing={() => {
          commit(draftRef.current);
          Keyboard.dismiss();
        }}
        keyboardType={decimals > 0 || (step != null && step < 1) ? 'decimal-pad' : 'number-pad'}
        returnKeyType="done"
        selectTextOnFocus
        accessibilityLabel={accessibilityLabel}
        accessibilityHint="Type a value"
        selectionColor={theme.primary}
        cursorColor={theme.primary}
        inputAccessoryViewID={Platform.OS === 'ios' ? accessoryId : undefined}
        placeholder={shown}
        style={[styles.input, webWidth, textStyle, Platform.OS === 'web' ? styles.webInput : null]}
      />
      {unit ? <Text style={unitStyle}> {unit}</Text> : null}
      {Platform.OS === 'ios' && !disabled ? (
        <InputAccessoryView nativeID={accessoryId}>
          <View style={styles.accessory}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Done"
              onPress={() => {
                commit(draftRef.current);
                Keyboard.dismiss();
              }}
              hitSlop={8}
            >
              <Text style={[styles.accessoryText, { color: theme.primary }]}>Done</Text>
            </Pressable>
          </View>
        </InputAccessoryView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center' },
  input: { paddingVertical: 0, paddingHorizontal: 0, margin: 0, minWidth: 44, textAlign: 'center' },
  webInput: { outlineStyle: 'none' } as never,
  accessory: {
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#12181A',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  accessoryText: { fontSize: 17, fontWeight: '800' },
});
