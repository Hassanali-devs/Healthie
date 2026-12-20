import { useApp } from '@/src/state/app';
import { Stage, StageCTA, leaveStage } from '@/src/ui/cinematic';
import { UnitsPicker } from '@/src/units/UnitsPicker';
import { useUnits } from '@/src/units/useUnits';
import { useState } from 'react';
import type { UnitPrefs } from '@/src/units/prefs';

export default function UnitsSettings() {
  const { profile } = useApp();
  const units = useUnits();
  const [draft, setDraft] = useState<UnitPrefs | null>(null);
  const current = draft ?? units.prefs;

  return (
    <Stage
      quiet
      photo="stage_units"
      sex={profile?.sex}
      chapters={[{ id: 'units', label: 'Units' }]}
      active={0}
      copy={{
        key: 'units.settings',
        eyebrow: 'Preferences',
        title: 'How you *measure*',
        subtitle: 'Pick each unit on its own. Mix kilograms with miles if that is how you train.',
      }}
      onBack={leaveStage}
      footer={
        <StageCTA
          id="units"
          label="Save units"
          tone="commit"
          onPress={async () => {
            await units.saveUnits(current);
            leaveStage();
          }}
        />
      }
    >
      <UnitsPicker value={profile ? current : units.prefs} onChange={setDraft} />
    </Stage>
  );
}
