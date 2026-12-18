import { applyDietPlanPatch, applyShortSessionPatch } from '@flex/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { FlexAiLockup } from '@/src/brand';
import {
  acceptPlan,
  getCurrentDietPlan,
  getCurrentPlan,
  getProposal,
  replaceDietPlanFromPatch,
  setProposalStatus,
  type ProposalRow,
} from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { wallClockMs } from '@/src/time';
import { Button, Note, Screen, StackHeader, Title } from '@/src/ui/kit';
import { useTheme } from '@/src/ui/theme';

const STALE_MS = 7 * 24 * 60 * 60 * 1000;

export default function Proposal() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, account, refresh } = useApp();
  const [proposal, setProposal] = useState<ProposalRow | null>(null);
  const [stale, setStale] = useState(false);
  useEffect(() => {
    if (!db || !account || !id) return;
    getProposal(db, account.id, String(id)).then((row) => {
      setProposal(row);
      setStale(row ? wallClockMs() - new Date(row.createdAt).getTime() > STALE_MS : false);
    });
  }, [db, account, id]);
  const patchPreview = useMemo(() => {
    const payload = proposal?.payload ?? {};
    const maxExercises = typeof payload.maxExercises === 'number' ? payload.maxExercises : 2;
    const maxMinutes = typeof payload.maxMinutes === 'number' ? payload.maxMinutes : 30;
    return {
      maxExercises,
      maxMinutes,
      mode: typeof payload.mode === 'string' ? payload.mode : 'shorten',
      weekday: typeof payload.weekday === 'number' ? payload.weekday : null,
      mealType: typeof payload.mealType === 'string' ? payload.mealType : null,
      recipeId: typeof payload.recipeId === 'string' ? payload.recipeId : null,
      servings: typeof payload.servings === 'number' ? payload.servings : null,
    };
  }, [proposal]);

  async function accept() {
    if (!db || !account || !proposal || proposal.status !== 'open' || stale) return;
    if (proposal.kind === 'weekly' || proposal.kind === 'adjust-session') {
      const current = await getCurrentPlan(db, account.id);
      if (current) {
        const next = applyShortSessionPatch(current.plan, {
          maxExercises: patchPreview.maxExercises,
          maxMinutes: patchPreview.maxMinutes,
        });
        await acceptPlan(db, account.id, { ...next, rationale: proposal.rationale }, proposal.rationale);
      }
      await setProposalStatus(db, account.id, proposal.id, 'accepted');
      await refresh();
      router.replace('/(tabs)/train');
      return;
    }
    if (proposal.kind === 'adjust-diet') {
      const current = await getCurrentDietPlan(db, account.id);
      if (current) {
        const next = applyDietPlanPatch(current.plan, proposal.payload ?? {});
        await replaceDietPlanFromPatch(db, account.id, next, proposal.rationale);
      }
      await setProposalStatus(db, account.id, proposal.id, 'accepted');
      await refresh();
      router.replace('/nutrition/meal-plan');
      return;
    }
    await setProposalStatus(db, account.id, proposal.id, 'accepted');
    await refresh();
    router.back();
  }

  async function reject() {
    if (!db || !account || !proposal) return;
    await setProposalStatus(db, account.id, proposal.id, 'rejected');
    router.back();
  }

  return (
    <Screen footer={<Button label="Apply" onPress={accept} disabled={!proposal || proposal.status !== 'open' || stale} />}>
      <StackHeader title="Plan review" />
      <FlexAiLockup height={40} flush style={{ marginBottom: 4 }} />
      <Title subtitle={proposal?.status ?? 'Loading'}>{proposal?.title ?? 'Proposal'}</Title>
      <Text style={{ color: theme.ink, lineHeight: 22 }}>{proposal?.rationale}</Text>
      {proposal?.kind === 'adjust-session' || proposal?.kind === 'weekly' ? (
        <View style={{ marginTop: 12, backgroundColor: theme.card, borderRadius: 18, padding: 14 }}>
          <Text style={{ color: theme.primary, fontWeight: '800', fontSize: 12, letterSpacing: 1 }}>DIFF</Text>
          <Text style={{ color: theme.ink, marginTop: 8, lineHeight: 20 }}>
            Shorten each training day to up to {patchPreview.maxExercises} exercises and {patchPreview.maxMinutes} minutes.
            Rest days stay unchanged. Nothing applies until you confirm — this is a tradeoff you asked for.
          </Text>
        </View>
      ) : null}
      {proposal?.kind === 'adjust-diet' ? (
        <View style={{ marginTop: 12, backgroundColor: theme.card, borderRadius: 18, padding: 14 }}>
          <Text style={{ color: theme.primary, fontWeight: '800', fontSize: 12, letterSpacing: 1 }}>DIET DIFF</Text>
          <Text style={{ color: theme.ink, marginTop: 8, lineHeight: 20 }}>
            Swap {patchPreview.mealType ?? 'a meal'}
            {patchPreview.weekday != null ? ` on day ${patchPreview.weekday + 1}` : ''}
            {patchPreview.recipeId ? ` to recipe ${patchPreview.recipeId}` : ''}.
            Logged meals stay untouched. Nothing applies until you confirm.
          </Text>
        </View>
      ) : null}
      {stale ? (
        <Note title="Stale" body="This proposal is older than 7 days and cannot be applied." />
      ) : (
        <Note title="Not applied yet" body="The current plan stays until you apply this." />
      )}
      <Button label="Reject" variant="soft" onPress={reject} />
    </Screen>
  );
}
