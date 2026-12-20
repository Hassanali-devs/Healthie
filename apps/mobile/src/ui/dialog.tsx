import { useEffect, useState } from 'react';
import { Alert, Modal, Platform, Pressable, StyleSheet, Text, View, type AlertButton } from 'react-native';
import { PressScale } from './motion';
import { useTheme } from './theme';

type Dialog = { id: number; title: string; message?: string; buttons: AlertButton[] };

let nextId = 0;
let show: ((dialog: Dialog) => void) | null = null;

// `Alert.alert` does nothing in react-native-web, so every confirm (finish workout, remove meal, delete account) was dead in a browser.
if (Platform.OS === 'web') {
  Alert.alert = (title, message, buttons) => {
    nextId += 1;
    show?.({ id: nextId, title: title ?? '', message: message ?? undefined, buttons: buttons?.length ? buttons : [{ text: 'OK' }] });
  };
}

/** Draws `Alert.alert` in the browser. Phones keep their own system dialog. */
export function DialogHost() {
  return Platform.OS === 'web' ? <WebDialogs /> : null;
}

function WebDialogs() {
  const theme = useTheme();
  const [queue, setQueue] = useState<Dialog[]>([]);
  const dialog = queue[0];

  useEffect(() => {
    show = (next) => setQueue((current) => [...current, next]);
    return () => {
      show = null;
    };
  }, []);

  if (!dialog) return null;

  const close = (button?: AlertButton) => {
    setQueue((current) => current.slice(1));
    button?.onPress?.();
  };
  const cancel = dialog.buttons.find((button) => button.style === 'cancel');

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => close(cancel)}>
      <View style={styles.scrim}>
        <Pressable accessibilityLabel="Dismiss" tabIndex={-1} style={StyleSheet.absoluteFill} onPress={() => close(cancel)} />
        <View role="alertdialog" accessibilityLabel={dialog.title} style={[styles.card, { backgroundColor: theme.card }]}>
          <Text style={[styles.title, { color: theme.ink }]}>{dialog.title}</Text>
          {dialog.message ? <Text style={[styles.message, { color: theme.muted }]}>{dialog.message}</Text> : null}
          <View style={styles.buttons}>
            {dialog.buttons.map((button, index) => {
              const tone = button.style === 'destructive' ? theme.warning : button.style === 'cancel' ? theme.ink : theme.primary;
              return (
                <PressScale key={`${button.text}-${index}`} accessibilityRole="button" onPress={() => close(button)} style={[styles.button, { backgroundColor: theme.cardMuted }]}>
                  <Text style={{ color: tone, fontSize: 15, fontWeight: '800' }}>{button.text ?? 'OK'}</Text>
                </PressScale>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.72)' },
  card: { width: '100%', maxWidth: 360, borderRadius: 28, padding: 22 },
  title: { fontSize: 20, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.5 },
  message: { marginTop: 8, fontSize: 14.5, lineHeight: 20 },
  buttons: { marginTop: 18, gap: 8 },
  button: { minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
