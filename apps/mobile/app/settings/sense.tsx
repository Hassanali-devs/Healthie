import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { loadSensePrefs, persistSensePrefs, sense, setCachedSensePrefs, type SensePrefs } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { MarqueeChoice, Stage, StageCTA, StageLink, leaveStage, type ChoiceOption } from '@/src/ui/cinematic';
import { voiceCoach } from '@/src/voice';
import { VOICE_PACKS } from '@/src/voice/pack/spec';

type PrefKey = Exclude<keyof SensePrefs, 'voicePack'>;

const OPTIONS: ChoiceOption<PrefKey>[] = [
  { value: 'haptics', label: 'Haptics', detail: 'Taps, dials, and selections' },
  { value: 'cues', label: 'Milestone sounds', detail: 'Set logged, save success, and soft errors' },
  { value: 'uiSounds', label: 'Dial tick sounds', detail: 'Quiet ticks while sliding weight, time, and steppers' },
  { value: 'restHaptics', label: 'Rest timer haptics', detail: 'Countdown ticks and a go cue when rest ends' },
  { value: 'restCues', label: 'Rest timer sounds', detail: 'Audio for the last seconds and the go cue' },
  { value: 'voiceCoach', label: 'Coach voice', detail: 'FLEX talks you through sets, rest, and runs' },
  { value: 'voiceHype', label: 'Hype lines', detail: 'Encouragement between cues. Off keeps essentials only' },
];

const CHAPTERS = [{ id: 'sense', label: 'Sense' }];

function demoEvent(key: PrefKey): 'success' | 'tick' | 'select' | 'restGo' {
  if (key === 'cues') return 'success';
  if (key === 'uiSounds') return 'tick';
  if (key === 'restCues' || key === 'restHaptics') return 'restGo';
  return 'select';
}

export default function SenseSettings() {
  const { db, account, profile } = useApp();
  const [draft, setDraft] = useState<SensePrefs>(() => sense.prefs());
  const [saved, setSaved] = useState(false);

  const load = useCallback(() => {
    if (!db || !account) return;
    loadSensePrefs(db, account.id).then((prefs) => {
      setDraft(prefs);
      setSaved(false);
    });
  }, [db, account]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const selected = OPTIONS.map((option) => option.value).filter((key) => draft[key]);
  const voiceName = VOICE_PACKS.find((pack) => pack.id === draft.voicePack)?.name ?? VOICE_PACKS[0]!.name;

  function toggle(key: PrefKey) {
    setSaved(false);
    const next = { ...draft, [key]: !draft[key] };
    setDraft(next);
    setCachedSensePrefs(next);
    if (key === 'voiceCoach' || key === 'voiceHype') {
      if (next.voiceCoach) voiceCoach.cue(key === 'voiceHype' && next.voiceHype ? 'restSkipped' : 'unmuted');
      return;
    }
    // Preview ignores the new pref so turning a channel off still lets the user hear/feel the sample.
    void sense.play(demoEvent(key), { preview: true });
  }

  async function save() {
    if (!db || !account) return;
    await persistSensePrefs(db, account.id, draft);
    setSaved(true);
    void sense.play('success', { preview: true });
  }

  return (
    <Stage
      quiet
      photo="watch"
      sex={profile?.sex}
      chapters={CHAPTERS}
      active={0}
      copy={{
        key: `sense.${saved ? 'saved' : 'edit'}`,
        eyebrow: 'FLEX Sense',
        title: saved ? 'Sense *saved.*' : 'Sound &*haptics*',
        subtitle: saved ? undefined : 'Dials, rest cues, logged sets, and your coach voice.',
      }}
      onBack={leaveStage}
      footer={<StageCTA id={saved ? 'saved' : 'save'} label={saved ? 'Saved' : 'Save'} onPress={save} />}
    >
      <MarqueeChoice label="Feedback preferences" options={OPTIONS} value={selected} onChange={toggle} multiple />
      <StageLink label={`Coach voice: ${voiceName}`} onPress={() => router.push('/settings/voice')} />
    </Stage>
  );
}
