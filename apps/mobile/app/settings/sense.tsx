import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { loadSensePrefs, persistSensePrefs, sense, setCachedSensePrefs, type SensePrefs } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { FinePrint, MarqueeChoice, Stage, StageCTA, leaveStage, type ChoiceOption } from '@/src/ui/cinematic';

type PrefKey = keyof SensePrefs;

const OPTIONS: ChoiceOption<PrefKey>[] = [
  { value: 'haptics', label: 'Haptics', detail: 'Taps, dials, and selections on this device' },
  { value: 'cues', label: 'Milestone sounds', detail: 'Set logged, save success, and soft errors' },
  { value: 'uiSounds', label: 'Dial tick sounds', detail: 'Quiet ticks while sliding weight, time, and steppers' },
  { value: 'restHaptics', label: 'Rest timer haptics', detail: 'Countdown ticks and a go cue when rest ends' },
  { value: 'restCues', label: 'Rest timer sounds', detail: 'Audio for the last seconds and the go cue' },
];

const CHAPTERS = [{ id: 'sense', label: 'Sense' }];

function demoEvent(key: PrefKey): 'success' | 'tick' | 'select' | 'restGo' {
  if (key === 'cues') return 'success';
  if (key === 'uiSounds') return 'tick';
  if (key === 'restCues' || key === 'restHaptics') return 'restGo';
  return 'select';
}

export default function SenseSettings() {
  const { db, account } = useApp();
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

  const selected = (Object.keys(draft) as PrefKey[]).filter((key) => draft[key]);

  function toggle(key: PrefKey) {
    setSaved(false);
    const next = { ...draft, [key]: !draft[key] };
    setDraft(next);
    setCachedSensePrefs(next);
    void sense.play(demoEvent(key));
  }

  async function save() {
    if (!db || !account) return;
    await persistSensePrefs(db, account.id, draft);
    setSaved(true);
    void sense.play('success');
  }

  return (
    <Stage
      quiet
      photo="watch"
      chapters={CHAPTERS}
      active={0}
      copy={{
        key: `sense.${saved ? 'saved' : 'edit'}`,
        eyebrow: 'FORMIQ Sense',
        title: saved ? 'Sense *saved.*' : 'Sound &*haptics*',
        subtitle: saved
          ? 'Your feedback prefs stay on this phone.'
          : 'Feel dials, rest, and logged sets — without noisy every-tap audio.',
      }}
      onBack={leaveStage}
      footer={<StageCTA id={saved ? 'saved' : 'save'} label={saved ? 'Saved' : 'Save'} onPress={save} />}
    >
      <MarqueeChoice label="Feedback preferences" options={OPTIONS} value={selected} onChange={toggle} multiple />
      <FinePrint title="On this device">
        Haptics use the system engine. Milestone sounds stay sparse; dial ticks stay off until you turn them on. Rest cues follow the workout timer.
      </FinePrint>
    </Stage>
  );
}
