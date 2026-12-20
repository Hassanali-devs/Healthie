import { COACH_WEEKDAYS, exerciseById, recipeById, scaleRecipe } from '@flex/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { previewCoachChange, type CoachChange, type CoachChangeRow, type CoachNo } from '@/src/data/coachChanges';
import { todayISO } from '@/src/data/dates';
import { acceptProposal, getProposal, setProposalStatus, type Db, type ProposalRow } from '@/src/data/db';
import { cine } from '@/src/run/components/Cinematic';
import { RunHeroPage } from '@/src/run/components/RunHeroPage';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { wallClockMs } from '@/src/time';
import { MealCard } from '@/src/ui/food/MealCard';
import { marketStill, mealStill } from '@/src/ui/food/mealStills';
import { cardPhoto } from '@/src/ui/coach/cardPhoto';
import { Button } from '@/src/ui/kit';
import { PressScale, StaggerItem } from '@/src/ui/motion';
import { exerciseStill, photos, sessionStill, type AthleteSex } from '@/src/ui/photos';
import { stillFocus } from '@/src/ui/stillFocus';
import { ExercisePreviewCard, startWorkout } from '@/src/ui/workout';

const STALE_MS = 7 * 24 * 60 * 60 * 1000;

type Review = { proposal: ProposalRow | null; change: CoachChange | CoachNo };

async function review(db: Db, userId: string, id: string): Promise<Review> {
  const proposal = await getProposal(db, userId, id);
  const no = (reason: string): Review => ({ proposal, change: { ok: false, reason } });
  if (!proposal) return no('This one isn’t here any more. Ask for it again in the chat.');
  if (proposal.status !== 'open') return no(proposal.status === 'accepted' ? 'This one is already done.' : 'You kept this one the way it was.');
  if (wallClockMs() - new Date(proposal.createdAt).getTime() > STALE_MS) return no('This is more than a week old. Ask for it again, so it fits how things are now.');
  return { proposal, change: await previewCoachChange(db, userId, proposal.kind, proposal.payload) };
}

/** What the coach wants to change, next to what's there now. Nothing happens until Apply. */
export default function ChangeReview() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, account, profile, plan, refresh } = useApp();
  const [current, setCurrent] = useState<Review | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const userId = account?.id;

  useEffect(() => {
    if (!db || !userId || !id) return;
    let left = false;
    review(db, userId, id)
      .catch((): Review => ({ proposal: null, change: { ok: false, reason: 'This one couldn’t be opened. Please try again.' } }))
      .then((next) => {
        if (!left) setCurrent(next);
      });
    return () => {
      left = true;
    };
  }, [db, userId, id]);

  if (!current) return <View style={styles.blank} />;
  const { change, proposal } = current;
  if (!change.ok) {
    // Opened from a card, so it opens on that card's photo.
    const shown = proposal && cardPhoto({ type: proposal.kind, payload: proposal.payload }, { sex: profile?.sex, plan: plan?.plan ?? null });
    return (
      <RunHeroPage
        id="change"
        photo={shown ? shown.source : photos.coach_hd}
        aspect={shown ? shown.aspect : 16 / 9}
        focusY={shown ? shown.y : 0.3}
        title="Not this time"
        subtitle={change.reason}
        onBack={back}
        footer={<Button label="Back to the chat" onPress={back} />}
      >
        {null}
      </RunHeroPage>
    );
  }

  async function act(task: (db: Db, userId: string) => Promise<void>) {
    if (!db || !userId || busy) return;
    setBusy(true);
    setError(null);
    try {
      await task(db, userId);
    } catch {
      void sense.play('error');
      setError('That didn’t save. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const apply = () =>
    act(async (database, user) => {
      // Worked out again, so it goes on top of whatever the plan is by now.
      const latest = await review(database, user, id);
      if (!latest.change.ok || !latest.proposal) return setCurrent(latest);
      await acceptProposal(database, user, latest.proposal, await latest.change.apply());
      await refresh();
      back();
    });
  const keep = () =>
    act(async (database, user) => {
      if (proposal) await setProposalStatus(database, user, proposal.id, 'rejected');
      back();
    });
  const { once } = change;
  const startOnce = () => act(async (database, user) => (once ? startWorkout(database, user, { ...once, localDate: todayISO() }) : undefined));
  const hero = heroPhoto(change.about, profile?.sex);

  return (
    <RunHeroPage
      id="change"
      photo={hero.source}
      aspect={hero.aspect}
      focusY={hero.focusY}
      title={change.title}
      titleLines={2}
      subtitle={change.subtitle}
      onBack={back}
      footer={
        <View style={styles.footer}>
          {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
          {once ? <Button label="Start it now, just today" disabled={busy} onPress={() => void startOnce()} /> : null}
          <Button label={once ? `Shorten every ${change.rows[0]?.label}` : 'Apply'} variant={once ? 'light' : 'primary'} disabled={busy} onPress={() => void apply()} />
          <PressScale accessibilityRole="button" disabled={busy} onPress={() => void keep()} style={styles.keep}>
            <Text style={styles.keepText}>Keep it as it is</Text>
          </PressScale>
        </View>
      }
    >
      {change.week ? (
        <StaggerItem index={0}>
          <WeekStrip {...change.week} />
        </StaggerItem>
      ) : null}
      {change.rows.length ? (
        <StaggerItem index={1} style={styles.card}>
          {change.rows.map((row, index) => (
            <Row key={row.label} row={row} first={index === 0} />
          ))}
        </StaggerItem>
      ) : null}
      {change.out ? (
        <>
          <Heading>Coming out</Heading>
          <GoingOut out={change.out} sex={profile?.sex} hideCalories={!change.rows.some((row) => row.label === 'Calories')} />
        </>
      ) : null}
      {change.notes.map((note) => (
        <Text key={note} style={styles.note}>{note}</Text>
      ))}
    </RunHeroPage>
  );
}

function back() {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)/coach');
}

/** Exercise stills are 3:4. Their focus runs from 0 (top) to 1 (bottom); a hero wants the middle of what it shows. */
function still(source: ImageSourcePropType) {
  return { source, aspect: 3 / 4, focusY: 0.31 + 0.38 * (stillFocus(source) ?? 0.5) };
}

function heroPhoto(about: CoachChange['about'], sex: AthleteSex | null | undefined) {
  if (about.kind === 'meal') return mealStill(about.recipeId);
  if (about.kind === 'food') return marketStill;
  if (about.kind === 'session') return still(sessionStill(about.label, about.exerciseIds, sex));
  const exercise = exerciseById(about.id);
  return still(exerciseStill(about.id, exercise?.primaryMuscle, exercise?.pattern, sex));
}

function Heading({ children }: { children: ReactNode }) {
  return <Text accessibilityRole="header" style={styles.heading}>{children}</Text>;
}

function GoingOut({ out, sex, hideCalories }: { out: NonNullable<CoachChange['out']>; sex: AthleteSex | null | undefined; hideCalories: boolean }) {
  if (out.kind === 'exercise') {
    const exercise = exerciseById(out.id);
    return exercise ? <ExercisePreviewCard exercise={exercise} sex={sex} onPress={() => router.push(`/exercise/${out.id}`)} /> : null;
  }
  const recipe = recipeById(out.recipeId);
  if (!recipe) return null;
  const { kcal, proteinG } = scaleRecipe(recipe, out.servings).nutrients;
  return (
    <MealCard
      recipeId={recipe.id}
      name={recipe.name}
      mealType={out.mealType}
      kcal={hideCalories ? null : Math.round(kcal)}
      proteinG={proteinG}
      onOpen={() => router.push(`/nutrition/recipes/${recipe.id}`)}
    />
  );
}

/** One fact, as it is now and as it would be. */
function Row({ row, first }: { row: CoachChangeRow; first: boolean }) {
  const same = row.before === row.after;
  return (
    <View
      accessible
      accessibilityLabel={`${row.label}: ${same ? `${row.after}, same as now` : `${row.before} now, ${row.after} after`}. ${row.detail ?? ''}`}
      style={[styles.row, !first && styles.rowLine]}
    >
      <Text style={styles.label}>{row.label}</Text>
      <View style={styles.values}>
        {same ? null : <Text style={styles.before}>{row.before}</Text>}
        <Text style={styles.after}>{row.after}</Text>
        {row.detail ? <Text style={styles.detail}>{row.detail}</Text> : null}
      </View>
    </View>
  );
}

/** The training days of the week now, and after. */
function WeekStrip({ before, after }: { before: boolean[]; after: boolean[] }) {
  const named = (days: boolean[]) => COACH_WEEKDAYS.filter((_, index) => days[index]).join(', ') || 'none';
  const line = (name: string, days: boolean[], color: string) => (
    <View style={styles.stripLine}>
      <Text style={styles.stripName}>{name}</Text>
      {days.map((training, index) => (
        <View key={COACH_WEEKDAYS[index]} style={[styles.day, training && { backgroundColor: color, borderColor: color }]} />
      ))}
    </View>
  );
  return (
    <View accessible accessibilityLabel={`Training days now: ${named(before)}. After: ${named(after)}.`} style={styles.strip}>
      <View style={styles.stripLine}>
        <View style={styles.stripName} />
        {COACH_WEEKDAYS.map((name) => (
          <Text key={name} style={styles.letter}>{name[0]}</Text>
        ))}
      </View>
      {line('Now', before, 'rgba(245,247,246,0.34)')}
      {line('New', after, cine.lime)}
    </View>
  );
}

const styles = StyleSheet.create({
  blank: { flex: 1, backgroundColor: '#000' },
  card: { marginBottom: 18, paddingHorizontal: 18, borderRadius: 30, backgroundColor: cine.base, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  row: { flexDirection: 'row', gap: 14, paddingVertical: 16 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.16)' },
  label: { width: 94, color: cine.lime, fontSize: 15, lineHeight: 20, fontWeight: '800' },
  values: { flex: 1, minWidth: 0 },
  before: { color: cine.muted, fontSize: 15, lineHeight: 20, fontWeight: '600', textDecorationLine: 'line-through' },
  after: { color: cine.ink, fontSize: 20, lineHeight: 26, fontWeight: '900', letterSpacing: -0.4 },
  detail: { color: cine.soft, fontSize: 14, lineHeight: 20, marginTop: 4 },
  strip: { gap: 8, marginTop: 4, marginBottom: 20 },
  stripLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stripName: { width: 40, color: cine.soft, fontSize: 14, fontWeight: '700' },
  letter: { flex: 1, color: cine.soft, fontSize: 13, fontWeight: '800', textAlign: 'center' },
  day: { flex: 1, height: 30, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' },
  heading: { color: cine.ink, fontSize: 26, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.7, marginTop: 4, marginBottom: 12 },
  note: { color: cine.soft, fontSize: 16, lineHeight: 23, marginBottom: 12 },
  footer: { gap: 8 },
  error: { color: cine.amber, fontSize: 15, lineHeight: 21, fontWeight: '600', textAlign: 'center' },
  keep: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  keepText: { color: cine.soft, fontSize: 16, fontWeight: '700' },
});
