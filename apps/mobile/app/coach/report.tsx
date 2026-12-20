import { SUPPLEMENT_QUESTIONS, type SupplementAnswers, type SupplementQuestion } from '@flex/fitness-engine';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { getCoachSettings, setCoachSetting } from '@/src/data/coachCare';
import { formatLongDate } from '@/src/data/dates';
import { addCoachTexts } from '@/src/data/db';
import { readReport, reportPdf, reportPhoto, type ReadReport, type ReportFile } from '@/src/data/labReportClient';
import {
  deleteLabReport,
  getSupplementAnswers,
  listLabReports,
  reportTexts,
  saveLabReport,
  saveSupplementAnswers,
  supplementCards,
  type LabReportRow,
} from '@/src/data/labs';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { FinePrint, MarqueeChoice, Stage, StageCTA, StageError, StageLink, leaveStage, type ChoiceOption } from '@/src/ui/cinematic';

type Beat = 'consent' | 'pick' | 'questions';
type Source = 'camera' | 'library' | 'pdf';
type Tick = Exclude<SupplementQuestion, 'medsListed'> | 'medsMissing';

const CHAPTERS = [{ id: 'report', label: 'Report' }];

const SOURCES: ChoiceOption<Source>[] = [
  { value: 'camera', label: 'Take a photo', detail: 'Of the page with the results' },
  { value: 'library', label: 'From your photos', detail: 'A photo or screenshot you already have' },
  { value: 'pdf', label: 'A PDF file', detail: 'From the lab’s email or your files' },
];

/** Every question as a box to tick. Unticked means "no". */
const TICKS: ChoiceOption<Tick>[] = [
  ...SUPPLEMENT_QUESTIONS.filter((item) => item.id !== 'medsListed').map((item) => ({ value: item.id as Tick, label: item.text })),
  { value: 'medsMissing', label: 'Some medicines I take aren’t in my profile' },
];

const SOURCE_KIND: Record<Source, 'photo' | 'pdf'> = { camera: 'photo', library: 'photo', pdf: 'pdf' };

/** Sends a blood test report to the coach, after a one-time consent. The coach answers in the chat. */
export default function SendReportScreen() {
  const { db, account, profile, coachWatch } = useApp();
  const [beat, setBeat] = useState<Beat | null>(null);
  const [source, setSource] = useState<Source>('camera');
  const [ticks, setTicks] = useState<Tick[]>([]);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [reports, setReports] = useState<LabReportRow[]>([]);
  const read = useRef<ReadReport | null>(null);

  const reload = useCallback(async () => {
    if (!db || !account) return;
    const [settings, list] = await Promise.all([getCoachSettings(db, account.id), listLabReports(db, account.id)]);
    setReports(list);
    setBeat((current) => current ?? (settings.reportConsentAt ? 'pick' : 'consent'));
  }, [db, account]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  async function agree() {
    if (!db || !account) return;
    await setCoachSetting(db, account.id, 'reportConsentAt', new Date().toISOString());
    void sense.play('commit');
    setBeat('pick');
  }

  async function chooseFile(from: Source): Promise<ReportFile | null | 'cancelled'> {
    if (from === 'pdf') {
      try {
        const DocumentPicker = await import('expo-document-picker');
        const picked = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
        if (picked.canceled || !picked.assets[0]) return 'cancelled';
        return reportPdf(picked.assets[0].uri);
      } catch {
        setError('PDFs need the latest version of the app. Send a photo of the page for now.');
        return 'cancelled';
      }
    }
    if (from === 'camera') {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setError('Allow the camera in Settings, or pick a photo you already have.');
        return 'cancelled';
      }
    }
    const shot =
      from === 'camera'
        ? await ImagePicker.launchCameraAsync({ quality: 0.9 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (shot.canceled || !shot.assets[0]) return 'cancelled';
    return reportPhoto(shot.assets[0].uri);
  }

  async function send() {
    if (!db || !account || busy) return;
    setError(undefined);
    const file = await chooseFile(source);
    if (file === 'cancelled') return;
    if (!file) {
      setError('I couldn’t open that file. Try another one.');
      return;
    }
    setBusy(true);
    try {
      const outcome = await readReport(file);
      if (!outcome.ok) {
        setError(outcome.message);
        return;
      }
      if (!outcome.report.isLabReport || !outcome.report.markers.length) {
        setError(reportTexts(outcome.report)[0]);
        return;
      }
      await saveLabReport(db, account.id, outcome.report, SOURCE_KIND[source]);
      read.current = outcome.report;
      void sense.play('success');
      const answers = await getSupplementAnswers(db, account.id);
      if (SUPPLEMENT_QUESTIONS.some((item) => answers[item.id] === undefined)) {
        setBeat('questions');
        return;
      }
      await finish(answers);
    } finally {
      setBusy(false);
    }
  }

  async function confirmAnswers() {
    if (!db || !account) return;
    const answers: SupplementAnswers = { medsListed: !ticks.includes('medsMissing') };
    for (const item of SUPPLEMENT_QUESTIONS) if (item.id !== 'medsListed') answers[item.id] = ticks.includes(item.id);
    await saveSupplementAnswers(db, account.id, answers);
    await finish(answers);
  }

  /** The coach explains the report in the chat, refits the plan if it needs to, and offers what the rules allow. */
  async function finish(answers: SupplementAnswers) {
    if (!db || !account || !profile || !read.current) return;
    const texts = reportTexts(read.current);
    const cards = await supplementCards(db, account.id, profile);
    const extra = answers.medsListed === false ? ['Add every medicine you take to your profile, then I can check supplements against them.'] : [];
    const offer = cards.length ? ['Based on your report and habits, these could help. Tap one to add it to your day:'] : [];
    await addCoachTexts(db, account.id, [...texts, ...extra, ...offer], cards.length ? { cards } : null);
    coachWatch('profile');
    router.replace('/(tabs)/coach');
  }

  function confirmRemove(id: string) {
    Alert.alert('Delete this report?', 'Its values are removed from this phone. Your coach stops using them.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          if (!db || !account) return;
          void deleteLabReport(db, account.id, id).then(() => {
            void sense.play('select');
            return reload();
          });
        },
      },
    ]);
  }

  const copy =
    beat === 'consent'
      ? {
          key: 'report.consent',
          eyebrow: 'Flex Coach',
          title: 'Send your *results.*',
          subtitle: 'Your coach reads blood test reports to fit your training and food around them.',
        }
      : beat === 'questions'
        ? {
            key: 'report.questions',
            eyebrow: 'Before any supplement',
            title: 'A few *checks.*',
            subtitle: 'Tick any that apply to you. Leave the rest. I only suggest supplements that are safe with your answers.',
          }
        : {
            key: 'report.pick',
            eyebrow: 'Flex Coach',
            title: 'Send a *report.*',
            subtitle: 'A blood test from the last year works best. The page with the numbers and the lab’s ranges is all I need.',
          };

  const footer =
    beat === 'consent' ? (
      <StageCTA id="agree" label="I agree" onPress={agree} />
    ) : beat === 'questions' ? (
      <StageCTA id="confirm" label="Confirm" onPress={confirmAnswers} />
    ) : (
      <StageCTA id={busy ? 'reading' : 'send'} label={busy ? 'Reading your report…' : 'Send to my coach'} onPress={send} disabled={busy || !beat} />
    );

  return (
    <Stage
      quiet
      photo="stage_health"
      sex={profile?.sex}
      chapters={CHAPTERS}
      active={0}
      copy={copy}
      onBack={() => (beat === 'questions' ? setBeat('pick') : leaveStage())}
      footer={footer}
      below={
        beat === 'pick' && reports.length ? (
          <MarqueeChoice
            label="Reports on this phone"
            options={reports.map((row) => ({
              value: row.id,
              label: `${row.kind === 'pdf' ? 'PDF report' : 'Photo report'}, ${row.markers} value${row.markers === 1 ? '' : 's'}`,
              detail: `From ${formatLongDate(row.takenOn)}. Tap to delete`,
            }))}
            value={null}
            onChange={confirmRemove}
          />
        ) : undefined
      }
    >
      {beat === 'consent' ? (
        <>
          <FinePrint title="What happens">Your report goes to our AI to read the numbers. It isn’t kept on our servers.</FinePrint>
          <FinePrint title="Where it stays">The values are saved on this phone only. You can delete them here at any time.</FinePrint>
          <FinePrint title="What it’s for">Coaching, not diagnosis. Anything out of range, I’ll tell you to show your doctor.</FinePrint>
          <StageLink label="Not now" onPress={leaveStage} />
        </>
      ) : beat === 'questions' ? (
        <MarqueeChoice
          label="Tick any that apply"
          options={TICKS}
          value={ticks}
          onChange={(tick: Tick) => setTicks((current) => (current.includes(tick) ? current.filter((item) => item !== tick) : [...current, tick]))}
          multiple
        />
      ) : beat === 'pick' ? (
        <>
          <MarqueeChoice label="Where’s your report?" options={SOURCES} value={source} onChange={setSource} />
          <StageError message={error} />
        </>
      ) : null}
    </Stage>
  );
}
