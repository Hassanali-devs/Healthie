import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Platform, Text } from 'react-native';
import { useConnectHealth } from '@/src/health/useConnectHealth';
import { useApp } from '@/src/state/app';
import { ConnectHealthBanner } from '@/src/ui/ConnectHealthBanner';
import { Screen, StackHeader, Title } from '@/src/ui/kit';
import { PressScale, StaggerItem } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

export default function HealthHome() {
  const theme = useTheme();
  const { profile } = useApp();
  const health = useConnectHealth();
  const diabetesAware = (profile?.conditionIds ?? []).some((id) => id === 'type2_diabetes' || id === 'prediabetes');
  const hasMeds = (profile?.medications ?? []).length > 0;
  const detailsHref = Platform.OS === 'ios' ? '/settings/health/apple' : '/settings/health/samsung';

  useFocusEffect(
    useCallback(() => {
      void health.refresh();
    }, [health.refresh]),
  );

  return (
    <Screen>
      <StackHeader title="Health" />
      <Title subtitle="What you log, and what your devices share.">Your health</Title>

      {health.needsConnect ? (
        <StaggerItem index={0}>
          <ConnectHealthBanner
            providerLabel={health.providerLabel}
            busy={health.busy}
            detail={health.detail}
            onConnect={() => void health.connect()}
          />
        </StaggerItem>
      ) : (
        <StaggerItem index={0}>
          <PressScale
            accessibilityRole="button"
            onPress={() => router.push(detailsHref as never)}
            style={{
              backgroundColor: theme.card,
              borderRadius: 28,
              padding: 18,
              marginBottom: 12,
            }}
          >
            <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.1 }}>
              {health.providerLabel.toUpperCase()}
            </Text>
            <Text style={{ color: theme.ink, fontSize: 22, fontWeight: '900', fontStyle: 'italic', marginTop: 8 }}>
              {health.state === 'connected' ? 'Connected' : 'Linked'}
            </Text>
            <Text style={{ color: theme.muted, marginTop: 6, lineHeight: 18 }}>
              {health.detail ?? 'Watch and phone stats sync on this device. Tap for sync & settings.'}
            </Text>
          </PressScale>
        </StaggerItem>
      )}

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

      <Row
        label={health.providerLabel}
        body={health.needsConnect ? 'One tap to connect' : 'Sync, permissions, details'}
        onPress={() => router.push(detailsHref as never)}
      />
      <Row label="Data controls" body="Choose which metrics to sync" onPress={() => router.push('/settings/health/permissions')} />
      <Row label="Sync status" body="Refresh & provenance" onPress={() => router.push('/settings/health/sync')} />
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
      <Text style={{ color: highlight ? theme.onPrimary : theme.ink, fontSize: 22, fontWeight: '900', fontStyle: 'italic', marginTop: 8 }}>{title}</Text>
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
