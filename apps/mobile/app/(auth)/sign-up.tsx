import { router } from 'expo-router';
import { useState } from 'react';
import { createUser, saveVerifyCode } from '@/src/data/db';
import { emailProblem, hashPassword, localCode, newSalt, passwordProblem } from '@/src/data/auth';
import { cloudAuthEnabled, cloudSignUp } from '@/src/data/cloudAuth';
import { useApp } from '@/src/state/app';
import {
  Beat,
  BigInput,
  MarqueeChoice,
  Stage,
  StageCTA,
  StageError,
  StageLink,
  auth,
  leaveStage,
  useBeats,
  type AuthBeat,
  type ChoiceOption,
} from '@/src/ui/cinematic';

const BEATS: readonly AuthBeat[] = ['email', 'password', 'gates'];

const GATES: ChoiceOption<'adult' | 'consent'>[] = [
  { value: 'adult', label: 'I am 18 or older', detail: 'FLEX is built for adults' },
  { value: 'consent', label: 'I agree to terms & privacy', detail: 'Required before an account is created' },
];

export default function SignUp() {
  const { db, setSession } = useApp();
  const pager = useBeats(BEATS);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adult, setAdult] = useState(false);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { beat } = pager;
  const story = { email, passwordLength: password.length, passwordOk: passwordProblem(password) === null, adult, consent };
  const { chapter, step } = auth.position(beat);

  function toggleGate(value: 'adult' | 'consent') {
    setError(null);
    if (value === 'adult') setAdult((current) => !current);
    else setConsent((current) => !current);
  }

  async function create() {
    if (!db) return;
    const emailError = emailProblem(email);
    const passwordError = passwordProblem(password);
    if (emailError) {
      pager.goTo('email');
      return setError(emailError);
    }
    if (passwordError) {
      pager.goTo('password');
      return setError(passwordError);
    }
    if (!adult) {
      pager.goTo('gates');
      return setError('FLEX is for adults. Confirm that you are 18 or older.');
    }
    if (!consent) {
      pager.goTo('gates');
      return setError('Consent is required before an account is created.');
    }
    try {
      if (cloudAuthEnabled()) {
        const cloud = await cloudSignUp({ db, email, password });
        if (!cloud.ok) return setError(cloud.message);
        await setSession(cloud.userId);
        if (cloud.needsEmailConfirm) {
          router.replace('/(auth)/verify');
          return;
        }
        router.replace('/');
        return;
      }

      const salt = newSalt();
      const account = await createUser(db, {
        email,
        passwordHash: await hashPassword(password, salt),
        salt,
        adultConfirmed: true,
      });
      const code = await localCode();
      await saveVerifyCode(db, account.email, code, 'verify');
      await setSession(account.id);
      router.replace({ pathname: '/(auth)/verify', params: { devCode: code } });
    } catch {
      setError('An account with that email already exists.');
    }
  }

  function advance() {
    setError(null);
    if (beat === 'email') {
      const problem = emailProblem(email);
      if (problem) return setError(problem);
      return pager.next();
    }
    if (beat === 'password') {
      const problem = passwordProblem(password);
      if (problem) return setError(problem);
      return pager.next();
    }
    return create();
  }

  return (
    <Stage
      photo={auth.backdrop('join', beat)}
      chapters={auth.chapters}
      active={chapter}
      step={step}
      copy={auth.copy('join', beat, story)}
      echo={auth.echo('join', beat, story)}
      atStart={pager.atStart}
      onBack={
        pager.atStart
          ? leaveStage
          : () => {
              setError(null);
              pager.back();
            }
      }
      footer={
        <>
          <StageError message={error ?? undefined} />
          <StageCTA id={beat} {...auth.cta('join', beat, story)} onPress={advance} />
          {beat === 'gates' ? <StageLink label="Read terms and privacy" onPress={() => router.push('/legal')} /> : null}
        </>
      }
    >
      <Beat id={beat} direction={pager.direction}>
        {beat === 'email' ? (
          <BigInput
            label="Email"
            value={email}
            onChangeText={(value) => {
              setError(null);
              setEmail(value);
            }}
            placeholder="you@email.com"
            autoFocus={!email}
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            returnKeyType="next"
            onSubmitEditing={advance}
          />
        ) : null}

        {beat === 'password' ? (
          <BigInput
            label="Password"
            value={password}
            onChangeText={(value) => {
              setError(null);
              setPassword(value);
            }}
            placeholder="••••••••"
            autoFocus
            autoCapitalize="none"
            autoComplete="new-password"
            autoCorrect={false}
            secureTextEntry
            textContentType="newPassword"
            returnKeyType="next"
            onSubmitEditing={advance}
          />
        ) : null}

        {beat === 'gates' ? (
          <MarqueeChoice
            label="Eligibility and consent"
            options={GATES}
            value={[...(adult ? (['adult'] as const) : []), ...(consent ? (['consent'] as const) : [])]}
            onChange={toggleGate}
            multiple
          />
        ) : null}
      </Beat>
    </Stage>
  );
}
