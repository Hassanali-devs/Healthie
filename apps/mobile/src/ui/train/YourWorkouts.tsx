import { exerciseById } from '@flex/fitness-engine';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { listTemplates, type WorkoutTemplate } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { RowProgramCard } from '@/src/ui/HeroCard';
import { Icon } from '@/src/ui/kit';
import { PressScale, StaggerItem } from '@/src/ui/motion';
import { sessionStill } from '@/src/ui/photos';
import { useTheme } from '@/src/ui/theme';

const LINKS = [
  { label: 'Build', icon: 'train', href: '/workout/builder' },
  { label: 'Library', icon: 'explore', href: '/exercise/library' },
  { label: 'History', icon: 'clock', href: '/workout/history' },
  { label: 'Records', icon: 'progress', href: '/workout/records' },
] as const;

/** Shortcuts to everything behind the plan, then the workouts the person built. */
export function YourWorkouts() {
  const theme = useTheme();
  const { db, account, profile } = useApp();
  const [saved, setSaved] = useState<WorkoutTemplate[]>([]);

  useFocusEffect(
    useCallback(() => {
      if (db && account) void listTemplates(db, account.id).then(setSaved);
    }, [db, account]),
  );

  return (
    <StaggerItem index={1}>
      <View style={styles.links}>
        {LINKS.map((link) => (
          <PressScale key={link.href} accessibilityRole="button" onPress={() => router.push(link.href)} style={[styles.link, { backgroundColor: theme.card }]}>
            <View style={[styles.icon, { backgroundColor: theme.primarySoft }]}>
              <Icon name={link.icon} color={theme.primary} size={18} />
            </View>
            <Text style={[styles.label, { color: theme.ink }]}>{link.label}</Text>
          </PressScale>
        ))}
      </View>
      {saved.length ? (
        <>
          <Text accessibilityRole="header" style={[styles.title, { color: theme.ink }]}>
            Your workouts
          </Text>
          {saved.map((template) => {
            const ids = template.items.map((item) => item.exerciseId);
            return (
              <RowProgramCard
                key={template.id}
                title={template.name}
                subtitle={ids.slice(0, 3).map((id) => exerciseById(id)?.name ?? id).join(', ')}
                intensity={`${ids.length} exercise${ids.length === 1 ? '' : 's'}`}
                image={sessionStill(template.name, ids, profile?.sex)}
                onPress={() => router.push(`/workout/custom/${template.id}`)}
              />
            );
          })}
        </>
      ) : null}
    </StaggerItem>
  );
}

const styles = StyleSheet.create({
  links: { flexDirection: 'row', gap: 8, marginBottom: 20 },
  link: { flex: 1, minWidth: 0, minHeight: 76, borderRadius: 22, alignItems: 'center', justifyContent: 'center', gap: 8 },
  icon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 12.5, fontWeight: '700' },
  title: { fontSize: 20, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.6, marginBottom: 12 },
});
