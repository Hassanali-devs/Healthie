import { router } from 'expo-router';
import { Platform, Text } from 'react-native';
import { useApp } from '@/src/state/app';
import { Screen, StackHeader, Title } from '@/src/ui/kit';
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
      <Title>Living map</Title>

      <StaggerItem index={1}>
        <Hero
          label="GLUCOSE"
          title="Glucose log"
          body="Fingerstick readings."
          highlight={diabetesAware}
          onPress={() => router.push('/health/glucose')}
        />
      </StaggerItem>
      <StaggerItem index={2}>
        <Hero
          label="VITALS"
          title="Blood pressure"
          body="Home cuff readings."
          onPress={() => router.push('/health/bp')}
        />
      </StaggerItem>
      <StaggerItem index={3}>
        <Hero
          label="VITALS"
          title="Sleep"
          body="Log last night’s hours."
          onPress={() => router.push('/health/sleep')}
        />
      </StaggerItem>
      <StaggerItem index={4}>
        <Hero
          label="RHYTHM"
          title="Meds check-in"
          body={hasMeds ? 'Timing habit only.' : 'Optional rhythm log.'}
          highlight={hasMeds}
          onPress={() => router.push('/health/meds')}
        />
      </StaggerItem>

      {Platform.OS !== 'android' ? <Row label="Apple Health" body="Connect later" onPress={() => router.push('/settings/health/apple')} /> : null}
      {Platform.OS !== 'ios' ? (
        <Row label="Samsung Health / Health Connect" body="Connect later" onPress={() => router.push('/settings/health/samsung')} />
      ) : null}
      <Row label="Data controls" body="Choose which metrics you want" onPress={() => router.push('/settings/health/permissions')} />
      <Row label="Sync status" body="Connection status" onPress={() => router.push('/settings/health/sync')} />
      <Row label="Progress photos" body="Optional" onPress={() => router.push('/progress/photos')} />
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
