import { router } from 'expo-router';
import { useState } from 'react';
import { emptyProfile, saveProfile } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { Beat, BigInput, Stage, StageCTA, TagChoice, intake, leaveStage, storyOf, useBeats, type IntakeBeat } from '@/src/ui/cinematic';

const BEATS: readonly IntakeBeat[] = ['allergens', 'pattern'];
const ALLERGENS = ['dairy', 'gluten', 'eggs', 'fish', 'nuts', 'soy'];
const ALLERGEN_OPTIONS = ALLERGENS.map((item) => ({ value: item, label: item.charAt(0).toUpperCase() + item.slice(1) }));
const PATTERNS = ['halal', 'vegetarian', 'no preference'];

export default function NutritionPrefs() {
  const { db, account, profile, refresh } = useApp();
  const pager = useBeats(BEATS);
  const [allergens, setAllergens] = useState<string[]>(profile?.allergens ?? []);
  const [pattern, setPattern] = useState(profile?.dietPattern ?? '');
  const { beat } = pager;
  const story = { ...storyOf(profile, account), allergens, dietPattern: pattern };
  const { chapter, step } = intake.position(beat);

  function toggle(id: string) {
    setAllergens((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  async function save() {
    if (!db || !account) return;
    await saveProfile(db, { ...(profile ?? emptyProfile(account.id)), allergens, dietPattern: pattern.trim() });
    await refresh();
    router.push('/(onboarding)/permissions');
  }

  function advance() {
    if (pager.atEnd) return save();
    pager.next();
  }

  return (
    <Stage
      photo={intake.backdrop(beat, story)}
      sex={story.sex}
      chapters={intake.chapters}
      active={chapter}
      step={step}
      copy={intake.copy(beat, story)}
      echo={intake.echo(beat, story)}
      atStart={pager.atStart}
      onBack={pager.atStart ? leaveStage : pager.back}
      chapterCard={!profile?.onboardingComplete}
      footer={<StageCTA id={beat} {...intake.cta(beat, story)} onPress={advance} />}
    >
      <Beat id={beat} direction={pager.direction}>
        {beat === 'allergens' ? <TagChoice label="Allergens to filter out" options={ALLERGEN_OPTIONS} value={allergens} onChange={toggle} strike /> : null}
        {beat === 'pattern' ? (
          <BigInput
            label="Eating pattern, optional"
            value={pattern}
            onChangeText={setPattern}
            placeholder="Your words"
            suggestions={PATTERNS}
            autoCapitalize="none"
            maxLength={60}
            returnKeyType="done"
            onSubmitEditing={advance}
          />
        ) : null}
      </Beat>
    </Stage>
  );
}
