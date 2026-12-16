import {
  featuredJourneys,
  featuredPrograms,
  JOURNEYS,
  PROGRAM_CATEGORIES,
  programsByCategory,
  recommendedJourneys,
  searchJourneys,
  type ProgramCategory,
} from '@flex/fitness-engine';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Image, ScrollView, Text, TextInput, View } from 'react-native';
import { todayISO, weekdayIndex } from '@/src/data/dates';
import { useApp } from '@/src/state/app';
import { HeroCard, RowProgramCard } from '@/src/ui/HeroCard';
import { Chip, Icon, TabScreen } from '@/src/ui/kit';
import { PressScale, StaggerItem } from '@/src/ui/motion';
import { journeyStill, programStill, sessionStill } from '@/src/ui/photos';
import { ResponsiveGrid, ResponsiveSplit, useResponsive } from '@/src/ui/responsive';
import { useTheme } from '@/src/ui/theme';

export default function Train() {
  const theme = useTheme();
  const { titleSize } = useResponsive();
  const { plan, profile } = useApp();
  const sex = profile?.sex;
  const [category, setCategory] = useState<ProgramCategory | 'all'>('all');
  const [query, setQuery] = useState('');
  const today = weekdayIndex(todayISO());
  const current = plan?.plan.days[today];
  const featured = featuredPrograms();

  const journeys = useMemo(() => {
    const recommended = recommendedJourneys(
      {
        goal: profile?.goal,
        conditionIds: profile?.conditionIds,
      },
      3,
    );
    if (recommended.length >= 3) return recommended;
    const featuredList = featuredJourneys();
    const merged = [...recommended];
    for (const journey of featuredList) {
      if (!merged.some((item) => item.id === journey.id)) merged.push(journey);
      if (merged.length >= 3) break;
    }
    return merged.length ? merged : JOURNEYS.slice(0, 3);
  }, [profile?.goal, profile?.conditionIds]);

  const journeyHero = journeys[0];
  const journeySecondary = journeys.slice(1, 3);

  const journeyCatalog = useMemo(() => {
    const q = query.trim();
    if (!q) return JOURNEYS;
    return searchJourneys(q);
  }, [query]);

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
          Train
        </Text>
        <Text style={{ color: theme.muted, marginTop: 6, marginBottom: 14 }}>
          Multi-week journeys and a session library
        </Text>
      </StaggerItem>

      {current?.kind === 'training' ? (
        <StaggerItem index={1}>
          <PressScale
            accessibilityRole="button"
            onPress={() => router.push(`/workout/template/plan-${current.weekday}`)}
            style={{ marginBottom: 14, width: '100%' }}
          >
            <View style={{ backgroundColor: theme.card, borderRadius: 24, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, width: '100%' }}>
              <Image source={sessionStill(current.label, current.exerciseIds, sex)} style={{ width: 56, height: 56, borderRadius: 16 }} />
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

      <StaggerItem index={2}>
        <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.1, marginBottom: 4 }}>FEATURED JOURNEYS</Text>
        <Text style={{ color: theme.ink, fontSize: 20, fontWeight: '800', letterSpacing: -0.6, marginBottom: 12 }}>
          Transformation tracks
        </Text>
      </StaggerItem>

      <StaggerItem index={3}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search journeys, programs, muscle, equipment…"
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

      <ResponsiveSplit
        style={{ marginBottom: 8, width: '100%' }}
        left={
          journeyHero ? (
            <StaggerItem index={4}>
              <HeroCard
                title={journeyHero.title}
                subtitle={journeyHero.subtitle}
                minutes={journeyHero.minutesPerSession}
                level={`${journeyHero.durationWeeks} weeks · ${journeyHero.level}`}
                image={journeyStill(journeyHero)}
                onPress={() => router.push(`/workout/journey/${journeyHero.id}`)}
              />
            </StaggerItem>
          ) : null
        }
        right={
          journeySecondary.length ? (
            <View style={{ gap: 12, width: '100%' }}>
              {journeySecondary.map((journey, index) => (
                <StaggerItem key={journey.id} index={5 + index}>
                  <RowProgramCard
                    title={journey.title}
                    subtitle={`${journey.durationWeeks} weeks · ${journey.minutesPerSession} min · ${journey.outcomeFocus}`}
                    intensity={journey.level}
                    image={journeyStill(journey)}
                    onPress={() => router.push(`/workout/journey/${journey.id}`)}
                    light={index % 2 === 1}
                  />
                </StaggerItem>
              ))}
            </View>
          ) : null
        }
      />

      <StaggerItem index={7}>
        <Text style={{ color: theme.ink, fontSize: 18, fontWeight: '700', marginTop: 4, marginBottom: 10 }}>
          All journeys
        </Text>
      </StaggerItem>

      {journeyCatalog.length === 0 ? (
        <StaggerItem index={8}>
          <View style={{ backgroundColor: theme.card, borderRadius: 24, padding: 16, marginBottom: 12 }}>
            <Text style={{ color: theme.muted }}>No journeys match that search.</Text>
          </View>
        </StaggerItem>
      ) : (
        <ResponsiveGrid>
          {journeyCatalog.map((journey, index) => (
            <StaggerItem key={`journey-${journey.id}`} index={8 + (index % 6)}>
              <RowProgramCard
                title={journey.title}
                subtitle={`${journey.durationWeeks} weeks · ${journey.level} · ${journey.outcomeFocus}`}
                intensity={journey.level}
                image={journeyStill(journey)}
                onPress={() => router.push(`/workout/journey/${journey.id}`)}
                light={index % 2 === 1}
              />
            </StaggerItem>
          ))}
        </ResponsiveGrid>
      )}

      <StaggerItem index={14}>
        <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.1, marginTop: 12, marginBottom: 4 }}>
          WORKOUT LIBRARY
        </Text>
        <Text style={{ color: theme.ink, fontSize: 20, fontWeight: '800', letterSpacing: -0.6, marginBottom: 6 }}>
          Choose a session
        </Text>
        <Text style={{ color: theme.muted, marginBottom: 14 }}>
          {programs.length} programs · filters update instantly
        </Text>
      </StaggerItem>

      <StaggerItem index={15} style={{ width: '100%' }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ width: '100%' }}
          contentContainerStyle={{ paddingBottom: 14, paddingRight: 8 }}
        >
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

      <ResponsiveSplit
        style={{ marginBottom: 8, width: '100%' }}
        left={
          hero ? (
            <StaggerItem index={16}>
              <HeroCard
                title={hero.title}
                subtitle={`${hero.seriesCount} series · ${hero.estimatedKcal} kcal est.`}
                minutes={hero.minutes}
                level={hero.level}
                image={programStill(hero, sex)}
                onPress={() => router.push(`/workout/program/${hero.id}`)}
                accent={false}
              />
            </StaggerItem>
          ) : null
        }
        right={
          secondary.length ? (
            <View style={{ gap: 12, width: '100%' }}>
              {secondary.map((program, index) => (
                <StaggerItem key={program.id} index={17 + index}>
                  <RowProgramCard
                    title={program.title}
                    subtitle={`${program.minutes} min · ${program.estimatedKcal}kcal · ${program.seriesCount} series`}
                    intensity={program.intensity}
                    image={programStill(program, sex)}
                    onPress={() => router.push(`/workout/program/${program.id}`)}
                    light={index % 2 === 1}
                  />
                </StaggerItem>
              ))}
            </View>
          ) : null
        }
      />

      <StaggerItem index={19}>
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
        <StaggerItem index={20}>
          <View style={{ backgroundColor: theme.card, borderRadius: 24, padding: 16 }}>
            <Text style={{ color: theme.muted }}>No programs match that search. Try another filter.</Text>
          </View>
        </StaggerItem>
      ) : (
        <ResponsiveGrid>
          {programs.map((program, index) => (
            <StaggerItem key={`grid-${program.id}`} index={20 + (index % 6)}>
              <RowProgramCard
                title={program.title}
                subtitle={`${program.minutes} min · ${program.estimatedKcal}kcal · ${program.seriesCount} series`}
                intensity={program.intensity}
                image={programStill(program, sex)}
                onPress={() => router.push(`/workout/program/${program.id}`)}
                light={index % 2 === 1}
              />
            </StaggerItem>
          ))}
        </ResponsiveGrid>
      )}

      <StaggerItem index={30}>
        <PressScale accessibilityRole="button" onPress={() => router.push('/workout/history')} style={{ marginTop: 8, marginBottom: 8 }}>
          <Text style={{ color: theme.primary, fontWeight: '700' }}>Workout history</Text>
        </PressScale>
      </StaggerItem>
    </TabScreen>
  );
}
