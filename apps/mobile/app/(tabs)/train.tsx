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
import { ScrollView, Text, TextInput, View } from 'react-native';
import { todayISO, weekdayIndex } from '@/src/data/dates';
import { useApp } from '@/src/state/app';
import { HeroCard, RowProgramCard } from '@/src/ui/HeroCard';
import { Chip, TabScreen } from '@/src/ui/kit';
import { PressScale, StaggerItem } from '@/src/ui/motion';
import { journeyStill, programStill, sessionStill } from '@/src/ui/photos';
import { ResponsiveGrid, ResponsiveSplit, useResponsive } from '@/src/ui/responsive';
import { TodayPlanHero } from '@/src/ui/TodayPlanHero';
import { YourWorkouts } from '@/src/ui/train/YourWorkouts';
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
  const featured = useMemo(() => featuredPrograms(), []);
  const searching = query.trim().length > 0;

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
    // The picks above the list are not listed twice.
    if (!q) return JOURNEYS.filter((journey) => !journeys.slice(0, 3).some((pick) => pick.id === journey.id));
    return searchJourneys(q);
  }, [query, journeys]);

  const programs = useMemo(() => {
    const base = programsByCategory(category);
    const q = query.trim().toLowerCase();
    if (!q) return category === 'all' ? base.filter((program) => !featured.slice(0, 3).some((pick) => pick.id === program.id)) : base;
    return base.filter((program) => {
      const hay = [program.title, program.subtitle, program.focus, ...program.tags].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }, [category, query, featured]);

  // Picks step aside for a search or a category, so the first card always fits what was asked for.
  const showPicks = !searching && category === 'all';
  const hero = showPicks ? featured[0] : undefined;
  const secondary = showPicks ? featured.slice(1, 3) : [];

  return (
    <TabScreen>
      <StaggerItem index={0}>
        <Text style={{ color: theme.muted, fontSize: 13, marginBottom: 4 }}>Explore</Text>
        <Text accessibilityRole="header" style={{ color: theme.ink, fontSize: titleSize, fontWeight: '900', fontStyle: 'italic', letterSpacing: -1.2, marginBottom: 16 }}>
          Plan
        </Text>
      </StaggerItem>

      {current?.kind === 'training' ? (
        <StaggerItem index={1}>
          <TodayPlanHero
            mode="training"
            title={current.label}
            detail={`${current.exerciseIds.length} exercise${current.exerciseIds.length === 1 ? '' : 's'}`}
            minutes={current.minutes}
            image={sessionStill(current.label, current.exerciseIds, sex)}
            onPress={() => router.push(`/workout/template/plan-${current.weekday}`)}
          />
        </StaggerItem>
      ) : null}

      <YourWorkouts />

      <StaggerItem index={2}>
        <Text style={{ color: theme.ink, fontSize: 20, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.6, marginBottom: 12 }}>
          Journeys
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
          journeyHero && !searching ? (
            <StaggerItem index={4}>
              <HeroCard
                title={journeyHero.title}
                subtitle={journeyHero.subtitle}
                minutes={journeyHero.minutesPerSession}
                level={`${journeyHero.durationWeeks} weeks · ${journeyHero.level}`}
                image={journeyStill(journeyHero, sex)}
                onPress={() => router.push(`/workout/journey/${journeyHero.id}`)}
              />
            </StaggerItem>
          ) : null
        }
        right={
          journeySecondary.length && !searching ? (
            <View style={{ gap: 12, width: '100%' }}>
              {journeySecondary.map((journey, index) => (
                <StaggerItem key={journey.id} index={5 + index}>
                  <RowProgramCard
                    title={journey.title}
                    subtitle={`${journey.durationWeeks} wk · ${journey.minutesPerSession} min`}
                    intensity={journey.level}
                    image={journeyStill(journey, sex)}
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
        <Text style={{ color: theme.ink, fontSize: 20, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.6, marginTop: 4, marginBottom: 10 }}>
          {searching ? 'Matching journeys' : 'More journeys'}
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
                subtitle={`${journey.durationWeeks} wk · ${journey.level}`}
                intensity={journey.level}
                image={journeyStill(journey, sex)}
                onPress={() => router.push(`/workout/journey/${journey.id}`)}
                light={index % 2 === 1}
              />
            </StaggerItem>
          ))}
        </ResponsiveGrid>
      )}

      <StaggerItem index={14}>
        <Text style={{ color: theme.ink, fontSize: 20, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.6, marginTop: 12, marginBottom: 14 }}>
          Sessions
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
                subtitle={`${hero.seriesCount} series`}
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
                    subtitle={`${program.minutes} min · ${program.level}`}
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
          <Text style={{ color: theme.ink, fontSize: 20, fontWeight: '900', fontStyle: 'italic', flex: 1, minWidth: 0 }} numberOfLines={1}>
            {searching ? 'Matching sessions' : category === 'all' ? 'More sessions' : PROGRAM_CATEGORIES.find((item) => item.id === category)?.label}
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
                subtitle={`${program.minutes} min · ${program.level}`}
                intensity={program.intensity}
                image={programStill(program, sex)}
                onPress={() => router.push(`/workout/program/${program.id}`)}
                light={index % 2 === 1}
              />
            </StaggerItem>
          ))}
        </ResponsiveGrid>
      )}

    </TabScreen>
  );
}
