import { router } from 'expo-router';
import { Platform, Text } from 'react-native';
import { useApp } from '@/src/state/app';
import { Note, Screen, StackHeader, Title } from '@/src/ui/kit';
import { PressScale, StaggerItem } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

export default function HealthHome() {
  const theme = useTheme();
  const { profile } = useApp();
  const diabetesAware = (profile?.conditionIds ?? []).some((id) => id === 'type2_diabetes' || id === 'prediabetes');
  const hasMeds = (profile?.medications ?? []).length > 0;

  return (
    <Screen>
      <StackHeader title="Health" />
      <Title subtitle="Manual logs work now. Wearable reads stay off until a native module is linked.">Living map</Title>
      <Note
        title="Manual logging stays available"
        body="Denying health access does not block workouts, food, weight, vitals, or glucose entry."
      />

      <StaggerItem index={1}>
        <Hero
          label="ON-DEVICE"
          title="Glucose log"
          body="Fingerstick readings stored locally. Never used for dosing."
          highlight={diabetesAware}
          onPress={() => router.push('/health/glucose')}
        />
      </StaggerItem>
      <StaggerItem index={2}>
        <Hero
          label="VITALS"
          title="Blood pressure"
          body="Home cuff readings. Lifestyle context only."
          onPress={() => router.push('/health/bp')}
        />
      </StaggerItem>
      <StaggerItem index={3}>
        <Hero
          label="VITALS"
          title="Sleep"
          body="Self-report hours — never invented wearable stages."
          onPress={() => router.push('/health/sleep')}
        />
      </StaggerItem>
      <StaggerItem index={4}>
        <Hero
          label="RHYTHM"
          title="Meds check-in"
          body={hasMeds ? 'Timing habit only. Dosing stays with your clinician.' : 'Optional rhythm log even before meds are on file.'}
          highlight={hasMeds}
          onPress={() => router.push('/health/meds')}
        />
      </StaggerItem>

      {Platform.OS !== 'android' ? <Row label="Apple Health" body="HealthKit module not linked in this build" onPress={() => router.push('/settings/health/apple')} /> : null}
      {Platform.OS !== 'ios' ? (
        <Row label="Samsung Health / Health Connect" body="Native module not linked yet" onPress={() => router.push('/settings/health/samsung')} />
      ) : null}
      <Row label="Data controls" body="Choose which metrics you want later" onPress={() => router.push('/settings/health/permissions')} />
      <Row label="Sync status" body="Honest empty states — no fake grants" onPress={() => router.push('/settings/health/sync')} />
      <Row label="Progress photos" body="Consent-gated, local only" onPress={() => router.push('/progress/photos')} />
    </Screen>
  );
}

function Hero({
  label,
  title,
  body,
  onPress,
  highlight,
}: {
  label: string;
  title: string;
  body: string;
  onPress: () => void;
  highlight?: boolean;
}) {
  const theme = useTheme();
  return (
    <PressScale
      accessibilityRole="button"
      onPress={onPress}
      style={{
        backgroundColor: highlight ? theme.primary : theme.card,
        borderRadius: 28,
        padding: 18,
        marginBottom: 12,
      }}
    >
      <Text style={{ color: highlight ? theme.onPrimary : theme.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.1 }}>
        {label}
      </Text>
      <Text style={{ color: highlight ? theme.onPrimary : theme.ink, fontSize: 22, fontWeight: '800', marginTop: 8 }}>{title}</Text>
      <Text style={{ color: highlight ? 'rgba(10,10,10,0.7)' : theme.muted, marginTop: 6, lineHeight: 18 }}>{body}</Text>
    </PressScale>
  );
}

function Row({ label, body, onPress }: { label: string; body: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <PressScale accessibilityRole="button" onPress={onPress} style={{ minHeight: 64, justifyContent: 'center', marginBottom: 4 }}>
      <Text style={{ color: theme.ink, fontWeight: '700' }}>{label}</Text>
      <Text style={{ color: theme.muted, marginTop: 2, fontSize: 13 }}>{body}</Text>
    </PressScale>
  );
}
