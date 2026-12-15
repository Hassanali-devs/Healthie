import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { addMeasurement, listMeasurements } from '@/src/data/db';
import { todayISO } from '@/src/data/dates';
import { useApp } from '@/src/state/app';
import { Button, Card, Field, Screen, StackHeader, Title } from '@/src/ui/kit';
import { useTheme } from '@/src/ui/theme';

export default function Measurements() {
  const theme = useTheme();
  const { db, account } = useApp();
  const [waist, setWaist] = useState('');
  const [chest, setChest] = useState('');
  const [hips, setHips] = useState('');
  const [rows, setRows] = useState<{ id: string; localDate: string; waistCm: number | null; chestCm: number | null; hipsCm: number | null }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => { if (db && account) listMeasurements(db, account.id).then(setRows); }, [db, account]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  async function save() {
    if (!db || !account) return;
    const parse = (value: string) => value.trim() ? Number(value) : null;
    const values = { waistCm: parse(waist), chestCm: parse(chest), hipsCm: parse(hips) };
    if (Object.values(values).some((value) => value !== null && (!Number.isFinite(value) || value <= 0))) return setError('Measurements must be blank or greater than zero.');
    await addMeasurement(db, account.id, todayISO(), values);
    setWaist(''); setChest(''); setHips(''); setError(null); load();
  }
  return (
    <Screen footer={<Button label="Save measurements" onPress={save} />}>
      <StackHeader title="Measurements" />
      <Title subtitle="Centimeters. Skip any field.">Body measurements</Title>
      <Field label="Waist" value={waist} onChangeText={setWaist} keyboardType="decimal-pad" />
      <Field label="Chest" value={chest} onChangeText={setChest} keyboardType="decimal-pad" />
      <Field label="Hips" value={hips} onChangeText={setHips} keyboardType="decimal-pad" />
      {error ? <Text style={{ color: theme.warning }}>{error}</Text> : null}
      {rows.map((row) => <Card key={row.id}><Text style={{ color: theme.ink }}>{row.localDate} · waist {row.waistCm ?? '—'} · chest {row.chestCm ?? '—'} · hips {row.hipsCm ?? '—'}</Text></Card>)}
    </Screen>
  );
}
