import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { loadSensePrefs, persistSensePrefs, sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { MarqueeChoice, Stage, StageCTA, leaveStage, type ChoiceOption } from '@/src/ui/cinematic';
import { voiceCoach } from '@/src/voice';
import { currentVoicePack } from '@/src/voice/coach';
import { VOICE_PACKS, isVoicePackId, type VoicePackId } from '@/src/voice/pack/spec';

const OPTIONS: ChoiceOption<VoicePackId>[] = VOICE_PACKS.map((pack) => ({ value: pack.id, label: pack.name, detail: pack.tagline }));
const CHAPTERS = [{ id: 'voice', label: 'Voice' }];

export default function VoiceSettings() {
  const { db, account, profile } = useApp();
  const [pack, setPack] = useState<VoicePackId>(() => currentVoicePack());

  useFocusEffect(
    useCallback(() => {
      if (!db || !account) return;
      void loadSensePrefs(db, account.id).then((prefs) => {
        if (isVoicePackId(prefs.voicePack)) setPack(prefs.voicePack);
      });
      return () => voiceCoach.stop();
    }, [db, account]),
  );

  function choose(next: VoicePackId) {
    setPack(next);
    voiceCoach.preview(next);
    if (db && account) void persistSensePrefs(db, account.id, { ...sense.prefs(), voicePack: next });
  }

  return (
    <Stage
      quiet
      photo="watch"
      sex={profile?.sex}
      chapters={CHAPTERS}
      active={0}
      copy={{
        key: 'voice.pick',
        eyebrow: 'FLEX Voice',
        title: 'Pick your *coach.*',
        subtitle: 'Tap a voice to hear it. Every line is recorded, so it plays instantly and works offline.',
      }}
      onBack={leaveStage}
      footer={<StageCTA id="done" label="Done" onPress={leaveStage} />}
    >
      <MarqueeChoice label="Coach voice" options={OPTIONS} value={pack} onChange={choose} />
    </Stage>
  );
}
