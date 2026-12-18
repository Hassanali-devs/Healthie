import { Link, Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { FlexMark } from '@/src/brand';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Not found' }} />
      <View style={styles.container}>
        <FlexMark size={56} style={styles.mark} />
        <Text style={styles.title}>This screen is not in the app.</Text>
        <Link href="/" style={styles.link}>
          <Text style={styles.linkText}>Go to the start</Text>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: '#000000' },
  mark: { marginBottom: 18 },
  title: { fontSize: 20, fontWeight: '900', fontStyle: 'italic', color: '#FFFFFF' },
  link: { marginTop: 16, minHeight: 44, justifyContent: 'center' },
  linkText: { fontSize: 16, color: '#C7FF32' },
});
