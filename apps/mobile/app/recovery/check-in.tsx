import { router } from 'expo-router';
import { useState } from 'react';
import { saveCheckIn } from '@/src/data/db';
import { todayISO } from '@/src/data/dates';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import {
  Beat,
  BigInput,
  CHECK_IN_WORDS,
  FinePrint,
  ScaleChoice,
  Stage,
  StageCTA,
  checkIn,
  leaveStage,
  useBeats,
  type CheckInBeat,
} from '@/src/ui/cinematic';

const BEATS: readonly CheckInBeat[] = ['energy', 'soreness', 'stress', 'note'];

export default function CheckIn() {
  const { db, account, profile } = useApp();
  const pager = useBeats(BEATS);
  const [energy, setEnergy] = useState(3);
  const [soreness, setSoreness] = useState(2);
  const [stress, setStress] = useState(2);
  const [note, setNote] = useState('');
  const { beat } = pager;
  const draft = { name: profile?.displayName, energy, soreness, stress, note };

  async function save() {
    if (!db || !account) return;
    await saveCheckIn(db, account.id, { localDate: todayISO(), energy, soreness, stress, note });
    void sense.play('success');
    router.back();
  }

  function advance() {
    if (pager.atEnd) return save();
    pager.next();
  }

  return (
    <Stage
      photo={checkIn.backdrop(beat, draft)}
      sex={profile?.sex}
      chapters={checkIn.chapters}
      active={pager.index}
      copy={checkIn.copy(beat, draft)}
      atStart={pager.atStart}
      onBack={pager.atStart ? leaveStage : pager.back}
      footer={<StageCTA id={beat} {...checkIn.cta(beat)} onPress={advance} />}
    >
      <Beat id={beat} direction={pager.direction}>
        {beat === 'energy' ? (
          <>
            <ScaleChoice label="Energy" value={energy} onChange={setEnergy} words={CHECK_IN_WORDS.energy} />
            <FinePrint title="Not medical clearance">If you have chest pain, fainting, or severe trouble breathing, stop and get urgent care.</FinePrint>
          </>
        ) : null}
        {beat === 'soreness' ? <ScaleChoice label="Soreness" value={soreness} onChange={setSoreness} words={CHECK_IN_WORDS.soreness} /> : null}
        {beat === 'stress' ? <ScaleChoice label="Stress" value={stress} onChange={setStress} words={CHECK_IN_WORDS.stress} /> : null}
        {beat === 'note' ? <BigInput label="Note, optional" value={note} onChangeText={setNote} placeholder="Slept badly, big day at work…" multiline maxLength={280} /> : null}
      </Beat>
    </Stage>
  );
}
