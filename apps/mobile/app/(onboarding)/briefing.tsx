import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Keyboard, Platform, StyleSheet, View } from 'react-native';
import { transcribeCoachAudio } from '@/src/data/coachClient';
import { setVoiceNotesAllowed, voiceNotesAllowed } from '@/src/data/coachConsent';
import { deleteCoachMemoryByKey, getCoachMemoryByKey, upsertCoachMemory } from '@/src/data/db';
import { INTAKE_BRIEF_KEY } from '@/src/data/intakeBrief';
import { useApp } from '@/src/state/app';
import {
  BigInput,
  FinePrint,
  Stage,
  StageCTA,
  StageError,
  StageLink,
  energyEstimate,
  intake,
  leaveStage,
  storyOf,
} from '@/src/ui/cinematic';
import { HoldToTalkMic, RecordingStrip, type VoiceDraft } from '@/src/ui/coach/CoachVoiceRecorder';

const BRIEF_LIMIT = 800;

const VOICE_ASK = {
  title: 'Send voice notes to OpenAI?',
  body: 'To turn what you say into text, FLEX sends the recording to OpenAI. Nothing else goes with it, and you can always type instead.',
};

export default function CoachBriefing() {
  const { db, account, profile } = useApp();
  const [brief, setBrief] = useState('');
  const [holdingVoice, setHoldingVoice] = useState(false);
  const [holdMs, setHoldMs] = useState(0);
  const [transcribing, setTranscribing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [voiceOk, setVoiceOk] = useState(false);
  const [voiceJustAllowed, setVoiceJustAllowed] = useState(false);
  const story = { ...storyOf(profile, account), brief };
  const omit = energyEstimate(profile)?.status === 'estimate' ? [] : (['energy'] as const);
  const { chapter, step } = intake.position('briefing', [...omit]);
  const busy = holdingVoice || transcribing || saving;

  useEffect(() => {
    if (!db || !account) return;
    void getCoachMemoryByKey(db, account.id, INTAKE_BRIEF_KEY).then((saved) => {
      if (saved) setBrief((current) => current || saved);
    });
  }, [account, db]);

  useEffect(() => {
    if (!db || !account) return;
    void voiceNotesAllowed(db, account.id).then(setVoiceOk);
  }, [account, db]);

  useEffect(() => {
    if (!holdingVoice) return;
    const started = Date.now();
    const tick = setInterval(() => setHoldMs(Date.now() - started), 200);
    return () => clearInterval(tick);
  }, [holdingVoice]);

  async function remember(note: string) {
    if (!db || !account) return;
    const trimmed = note.trim().slice(0, BRIEF_LIMIT);
    if (trimmed) {
      await upsertCoachMemory(db, account.id, {
        kind: 'note',
        key: INTAKE_BRIEF_KEY,
        value: trimmed,
        source: 'intake',
      });
    } else {
      await deleteCoachMemoryByKey(db, account.id, INTAKE_BRIEF_KEY);
    }
  }

  async function continueWithNote() {
    if (busy) return;
    setSaving(true);
    setError(null);
    try {
      await remember(brief);
      router.push('/(onboarding)/building');
    } finally {
      setSaving(false);
    }
  }

  async function skip() {
    if (busy) return;
    setSaving(true);
    setError(null);
    try {
      await remember('');
      router.push('/(onboarding)/building');
    } finally {
      setSaving(false);
    }
  }

  /** Nothing is recorded or sent until they say yes: the recording goes to OpenAI to be written out. */
  function askVoice() {
    if (!db || !account) return;
    const allow = () => {
      void setVoiceNotesAllowed(db, account.id, true).then(() => {
        setVoiceOk(true);
        setVoiceJustAllowed(true);
      });
    };
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(`${VOICE_ASK.title}\n\n${VOICE_ASK.body}`)) allow();
      return;
    }
    Alert.alert(VOICE_ASK.title, VOICE_ASK.body, [
      { text: 'Type instead', style: 'cancel' },
      { text: 'Allow', onPress: allow },
    ]);
  }

  async function onRecorded(draft: VoiceDraft) {
    setTranscribing(true);
    setError(null);
    try {
      const transcribed = await transcribeCoachAudio({ uri: draft.uri, mimeType: 'audio/m4a' });
      if (!transcribed.ok) {
        setError(transcribed.message || 'Couldn’t catch that voice note. Type it, try again, or skip.');
        return;
      }
      setBrief((current) => {
        const next = current.trim() ? `${current.trim()} ${transcribed.text}` : transcribed.text;
        return next.slice(0, BRIEF_LIMIT);
      });
    } finally {
      setTranscribing(false);
    }
  }

  return (
    <Stage
      photo={intake.backdrop('briefing', story)}
      sex={story.sex}
      chapters={intake.chapters}
      active={chapter}
      step={step}
      copy={intake.copy('briefing', story)}
      echo={intake.echo('briefing', story)}
      onBack={leaveStage}
      chapterCard={!profile?.onboardingComplete}
      footer={
        <>
          <StageCTA
            id="briefing"
            {...intake.cta('briefing', story)}
            onPress={() => void continueWithNote()}
            disabled={busy}
          />
          <StageLink label={saving ? 'Please wait…' : 'Skip for now'} onPress={() => void skip()} />
        </>
      }
    >
      <View style={styles.row}>
        <View style={styles.field}>
          {holdingVoice ? (
            <RecordingStrip durationMs={holdMs} />
          ) : (
            <BigInput
              label="Note for your coach, optional"
              value={brief}
              onChangeText={setBrief}
              placeholder="Food, training, schedule, anything else"
              multiline
              maxLength={BRIEF_LIMIT}
              autoCapitalize="sentences"
            />
          )}
        </View>
        <HoldToTalkMic
          disabled={transcribing || saving}
          blocked={!voiceOk}
          onBlocked={askVoice}
          recording={holdingVoice}
          onRecordingChange={(active) => {
            if (active) {
              Keyboard.dismiss();
              setHoldMs(0);
            }
            setHoldingVoice(active);
          }}
          onRecorded={(draft) => {
            void onRecorded(draft);
          }}
        />
      </View>
      <FinePrint title="Optional">
        {transcribing
          ? 'Turning that voice note into text…'
          : voiceJustAllowed
            ? 'Now hold the mic and talk. Let go when you’re done.'
            : 'Type it, or hold the mic. Skip if you are ready for the week.'}
      </FinePrint>
      <StageError message={error ?? undefined} />
    </Stage>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  field: { flex: 1, minWidth: 0 },
});
