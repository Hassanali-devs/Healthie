import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Switch, Text, View } from 'react-native';
import {
  hasSnapConsent,
  isSnapAutoLogEnabled,
  setSnapAutoLog,
  setSnapConsent,
} from '@/src/data/snapActions';
import { useApp } from '@/src/state/app';
import { Note, Screen, StackHeader } from '@/src/ui/kit';
import { switchColors } from '@/src/ui/switchColors';
import { useTheme } from '@/src/ui/theme';

export default function SnapSettings() {
  const theme = useTheme();
  const { db, account } = useApp();
  const [consent, setConsent] = useState(false);
  const [autoLog, setAutoLog] = useState(true);

  const load = useCallback(() => {
    if (!db || !account) return;
    Promise.all([hasSnapConsent(db, account.id), isSnapAutoLogEnabled(db, account.id)]).then(
      ([c, a]) => {
        setConsent(c);
        setAutoLog(a);
      },
    );
  }, [db, account]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <Screen>
      <StackHeader title="Snap" />
      <Text style={{ color: theme.ink, fontSize: 28, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.6 }}>Snap preferences</Text>
      <Note
        title="How Snap works"
        body="Photos are sent to the FLEX API and an AI vision provider to identify food and products. Results, coach remarks, and photos stay on this device in Snap media."
      />

      <View style={{ backgroundColor: theme.card, borderRadius: 22, padding: 16, marginTop: 12, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: theme.ink, fontWeight: '700' }}>AI vision consent</Text>
            <Text style={{ color: theme.muted, marginTop: 4, fontSize: 13 }}>
              Required to analyze photos.
            </Text>
          </View>
          <Switch
            {...switchColors(theme)}
            value={consent}
            onValueChange={async (value) => {
              if (!db || !account) return;
              await setSnapConsent(db, account.id, value);
              setConsent(value);
            }}
          />
        </View>
        <View style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.06)' }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: theme.ink, fontWeight: '700' }}>Auto-log meals</Text>
            <Text style={{ color: theme.muted, marginTop: 4, fontSize: 13 }}>
              When confidence is solid, log to the diary immediately with Undo.
            </Text>
          </View>
          <Switch
            {...switchColors(theme)}
            value={autoLog}
            onValueChange={async (value) => {
              if (!db || !account) return;
              await setSnapAutoLog(db, account.id, value);
              setAutoLog(value);
            }}
          />
        </View>
      </View>
    </Screen>
  );
}
