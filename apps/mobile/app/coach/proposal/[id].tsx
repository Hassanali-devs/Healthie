import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { acceptPlan, getCurrentPlan, getProposal, setProposalStatus, type ProposalRow } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { Button, Note, Screen, StackHeader, Title } from '@/src/ui/kit';
import { useTheme } from '@/src/ui/theme';

export default function Proposal() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, account, refresh } = useApp();
  const [proposal, setProposal] = useState<ProposalRow | null>(null);
  useEffect(() => { if (db && account && id) getProposal(db, account.id, String(id)).then(setProposal); }, [db, account, id]);
  const stale = proposal ? Date.now() - new Date(proposal.createdAt).getTime() > 7 * 24 * 60 * 60 * 1000 : false;
  async function accept() {
    if (!db || !account || !proposal || proposal.status !== 'open' || stale) return;
    if (proposal.kind === 'weekly' || proposal.kind === 'adjust-session') {
      const current = await getCurrentPlan(db, account.id);
      if (current) {
        const days = current.plan.days.map((day) => day.kind === 'training' ? { ...day, exerciseIds: day.exerciseIds.slice(0, 2), minutes: Math.min(day.minutes, 30), label: `${day.label} short` } : day);
        await acceptPlan(db, account.id, { ...current.plan, days, rationale: proposal.rationale }, proposal.rationale);
      }
    }
    await setProposalStatus(db, account.id, proposal.id, 'accepted');
    await refresh();
    router.replace('/(tabs)/train');
  }
  async function reject() {
    if (!db || !account || !proposal) return;
    await setProposalStatus(db, account.id, proposal.id, 'rejected');
    router.back();
  }
  return (
    <Screen footer={<Button label="Apply" onPress={accept} disabled={!proposal || proposal.status !== 'open' || stale} />}>
      <StackHeader title="Plan review" />
      <Title subtitle={proposal?.status ?? 'Loading'}>{proposal?.title ?? 'Proposal'}</Title>
      <Text style={{ color: theme.ink, lineHeight: 22 }}>{proposal?.rationale}</Text>
      {stale ? <Note title="Stale" body="This proposal is older than 7 days and cannot be applied." /> : <Note title="Not applied yet" body="The current plan stays until you apply this." />}
      <Button label="Reject" variant="soft" onPress={reject} />
    </Screen>
  );
}
