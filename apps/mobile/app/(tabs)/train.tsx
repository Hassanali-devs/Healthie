import {
  featuredPrograms,
  PROGRAM_CATEGORIES,
  programsByCategory,
  type ProgramCategory,
} from '@formiq/fitness-engine';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Image, ScrollView, Text, TextInput, View } from 'react-native';
import { todayISO, weekdayIndex } from '@/src/data/dates';
import { useApp } from '@/src/state/app';
import { HeroCard, RowProgramCard } from '@/src/ui/HeroCard';
import { Chip, Icon, TabScreen } from '@/src/ui/kit';
import { PressScale, StaggerItem } from '@/src/ui/motion';
import { programPhoto, sessionPhoto } from '@/src/ui/photos';
import { ResponsiveGrid, ResponsiveSplit, useResponsive } from '@/src/ui/responsive';
import { useTheme } from '@/src/ui/theme';

export default function Train() {
  const theme = useTheme();
  const { titleSize } = useResponsive();
  const { plan } = useApp();
  const [category, setCategory] = useState<ProgramCategory | 'all'>('all');
  const [query, setQuery] = useState('');
  const today = weekdayIndex(todayISO());
  const current = plan?.plan.days[today];
  const featured = featuredPrograms();

  const programs = useMemo(() => {
    const base = programsByCategory(category);
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter((program) => {
      const hay = [program.title, program.subtitle, program.focus, ...program.tags].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }, [category, query]);

  const hero = featured[0] ?? programs[0];
  const secondary = featured.slice(1, 3);

  return (
    <TabScreen>
      <StaggerItem index={0}>
        <Text style={{ color: theme.muted, fontSize: 13, marginBottom: 4 }}>Explore</Text>
        <Text accessibilityRole="header" style={{ color: theme.ink, fontSize: titleSize, fontWeight: '800', letterSpacing: -1.2 }}>
          Choose a workout
        </Text>
        <Text style={{ color: theme.muted, marginTop: 6, marginBottom: 14 }}>
          {programs.length} programs · filters update instantly
        </Text>
      </StaggerItem>

      <StaggerItem index={1}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search programs, muscle, equipment…"
          placeholderTextColor={theme.muted}
          style={{
            minHeight: 48,
            borderRadius: 18,
            backgroundColor: theme.card,
            color: theme.ink,
            paddingHorizontal: 16,
            marginBottom: 14,
            fontSize: 15,
            width: '100%',
          }}
        />
      </StaggerItem>

      <StaggerItem index={2}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 14, paddingRight: 8 }}>
          {PROGRAM_CATEGORIES.map((item) => (
            <Chip
              key={item.id}
              label={item.label}
              selected={category === item.id}
              onPress={() => setCategory(item.id)}
            />
          ))}
        </ScrollView>
      </StaggerItem>

      {current?.kind === 'training' ? (
        <StaggerItem index={3}>
          <PressScale
            accessibilityRole="button"
            onPress={() => router.push(`/workout/template/plan-${current.weekday}`)}
            style={{ marginBottom: 14, width: '100%' }}
          >
            <View style={{ backgroundColor: theme.card, borderRadius: 24, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, width: '100%' }}>
              <Image source={sessionPhoto(current.label)} style={{ width: 56, height: 56, borderRadius: 16 }} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '700', letterSpacing: 0.8 }}>TODAY’S PLAN</Text>
                <Text style={{ color: theme.ink, fontWeight: '800', fontSize: 16 }} numberOfLines={1}>{current.label}</Text>
                <Text style={{ color: theme.muted }} numberOfLines={1}>{current.minutes} min · {current.exerciseIds.length} exercises</Text>
              </View>
              <Icon name="train" color={theme.primary} />
            </View>
          </PressScale>
        </StaggerItem>
      ) : null}

      <ResponsiveSplit
        style={{ marginBottom: 8, width: '100%' }}
        left={
          hero ? (
            <StaggerItem index={4}>
              <HeroCard
                title={hero.title}
                subtitle={`${hero.seriesCount} series · ${hero.estimatedKcal} kcal est.`}
                minutes={hero.minutes}
                level={hero.level}
                image={programPhoto(hero.photoKey)}
                onPress={() => router.push(`/workout/program/${hero.id}`)}
              />
            </StaggerItem>
          ) : null
        }
        right={
          secondary.length ? (
            <View style={{ gap: 12, width: '100%' }}>
              {secondary.map((program, index) => (
                <StaggerItem key={program.id} index={5 + index}>
                  <RowProgramCard
                    title={program.title}
                    subtitle={`${program.minutes} min · ${program.estimatedKcal}kcal · ${program.seriesCount} series`}
                    intensity={program.intensity}
                    image={programPhoto(program.photoKey)}
                    onPress={() => router.push(`/workout/program/${program.id}`)}
                    light={index % 2 === 1}
                  />
                </StaggerItem>
              ))}
            </View>
          ) : null
        }
      />

      <StaggerItem index={7}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, marginBottom: 12, width: '100%' }}>
          <Text style={{ color: theme.ink, fontSize: 20, fontWeight: '700', flex: 1, minWidth: 0 }} numberOfLines={1}>
            {category === 'all' ? 'All programs' : PROGRAM_CATEGORIES.find((item) => item.id === category)?.label}
          </Text>
          <PressScale accessibilityRole="button" onPress={() => router.push('/exercise/library')}>
            <Text style={{ color: theme.primary, fontWeight: '700' }}>Exercise library</Text>
          </PressScale>
        </View>
      </StaggerItem>

      {programs.length === 0 ? (
        <StaggerItem index={8}>
          <View style={{ backgroundColor: theme.card, borderRadius: 24, padding: 16 }}>
            <Text style={{ color: theme.muted }}>No programs match that search. Try another filter.</Text>
          </View>
        </StaggerItem>
      ) : (
        <ResponsiveGrid>
          {programs.map((program, index) => (
            <StaggerItem key={`grid-${program.id}`} index={8 + (index % 6)}>
              <RowProgramCard
                title={program.title}
                subtitle={`${program.minutes} min · ${program.estimatedKcal}kcal · ${program.seriesCount} series`}
                intensity={program.intensity}
                image={programPhoto(program.photoKey)}
                onPress={() => router.push(`/workout/program/${program.id}`)}
                light={index % 2 === 1}
              />
            </StaggerItem>
          ))}
        </ResponsiveGrid>
      )}

      <StaggerItem index={20}>
        <PressScale accessibilityRole="button" onPress={() => router.push('/workout/history')} style={{ marginTop: 8, marginBottom: 8 }}>
          <Text style={{ color: theme.primary, fontWeight: '700' }}>Workout history</Text>
        </PressScale>
      </StaggerItem>
    </TabScreen>
  );
}
