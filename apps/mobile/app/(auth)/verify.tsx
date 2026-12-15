import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { localCode } from '@/src/data/auth';
import { checkCode, markVerified, saveVerifyCode } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { BigInput, FinePrint, Stage, StageCTA, StageError, StageLink, auth, leaveStage } from '@/src/ui/cinematic';

export default function Verify() {
  const params = useLocalSearchParams<{ devCode?: string }>();
  const { db, account, refresh } = useApp();
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState(params.devCode ?? '');
  const [error, setError] = useState<string | null>(null);
  const story = { email: account?.email, codeLength: code.trim().length };
  const { chapter, step } = auth.position('verify');

  async function submit() {
    if (!db || !account) return;
    const result = await checkCode(db, account.email, code, 'verify');
    if (!result.ok) return setError(result.reason);
    await markVerified(db, account.email);
    await refresh();
    router.replace('/(onboarding)/sex');
  }

  async function resend() {
    if (!db || !account) return;
    const next = await localCode();
    const saved = await saveVerifyCode(db, account.email, next, 'verify');
    if (!saved.ok) return setError(saved.reason);
    setDevCode(next);
    setError(null);
  }

  return (
    <Stage
      photo={auth.backdrop('join', 'verify')}
      chapters={auth.chapters}
      active={chapter}
      step={step}
      copy={auth.copy('join', 'verify', story)}
      echo={auth.echo('join', 'verify', story)}
      onBack={leaveStage}
      footer={
        <>
          <StageError message={error ?? undefined} />
          <StageCTA id="verify" {...auth.cta('join', 'verify', story)} onPress={submit} />
          <StageLink label="Resend code" onPress={resend} />
        </>
      }
    >
      <BigInput
        label="6-digit code"
        value={code}
        onChangeText={(value) => {
          setError(null);
          setCode(value.replace(/\D/g, ''));
        }}
        placeholder="000000"
        autoFocus={!code}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={6}
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      <FinePrint title="Local verification">{devCode ? `Development code: ${devCode}` : 'Request a code. It stays on this device.'}</FinePrint>
    </Stage>
  );
}
