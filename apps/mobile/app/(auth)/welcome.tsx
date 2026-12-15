import { Link, router } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { OpeningStage, StageCTA, opening } from '@/src/ui/cinematic';

export default function Welcome() {
  return (
    <OpeningStage
      scenes={opening.scenes}
      chapters={opening.chapters}
      title={opening.title}
      subtitle={opening.subtitle}
      footer={
        <>
          <StageCTA id="opening" {...opening.cta} onPress={() => router.push('/(auth)/sign-up')} />
          <Link href="/(auth)/sign-in" style={styles.member}>
            Already a member? <Text style={styles.signIn}>Sign in</Text>
          </Link>
          <Link href="/legal" style={styles.legal}>
            Terms and privacy
          </Link>
        </>
      }
    />
  );
}

const styles = StyleSheet.create({
  member: { alignSelf: 'center', textAlign: 'center', paddingTop: 18, paddingBottom: 8, paddingHorizontal: 12, color: 'rgba(255,255,255,0.62)', fontSize: 15 },
  signIn: { color: '#FFFFFF', fontWeight: '800' },
  legal: { alignSelf: 'center', textAlign: 'center', paddingVertical: 8, paddingHorizontal: 12, color: 'rgba(255,255,255,0.4)', fontSize: 12.5, letterSpacing: 0.2 },
});
