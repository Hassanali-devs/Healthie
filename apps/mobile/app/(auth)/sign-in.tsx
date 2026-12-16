import { router } from 'expo-router';
import { useState } from 'react';
import { findUserAuth } from '@/src/data/db';
import { emailProblem, hashPassword } from '@/src/data/auth';
import { cloudAuthEnabled, cloudSignIn } from '@/src/data/cloudAuth';
import { useApp } from '@/src/state/app';
import {
  Beat,
  BigInput,
  Stage,
  StageCTA,
  StageError,
  StageLink,
  auth,
  leaveStage,
  useBeats,
  type AuthBeat,
} from '@/src/ui/cinematic';

const BEATS: readonly AuthBeat[] = ['email', 'password'];

export default function SignIn() {
  const { db, setSession } = useApp();
  const pager = useBeats(BEATS);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { beat } = pager;
  const story = { email, passwordLength: password.length };
  const { chapter, step } = auth.position(beat);

  async function signIn() {
    if (!db) return;
    if (emailProblem(email)) {
      pager.goTo('email');
      return setError('Enter the email on your account.');
    }

    if (cloudAuthEnabled()) {
      const cloud = await cloudSignIn({ db, email, password });
      if (!cloud.ok) return setError(cloud.message);
      await setSession(cloud.userId);
      if (cloud.needsEmailConfirm) router.replace('/(auth)/verify');
      else router.replace('/');
      return;
    }

    const found = await findUserAuth(db, email);
    if (!found) return setError('Those credentials were not recognized.');
    const hash = await hashPassword(password, found.salt);
    if (hash !== found.passwordHash) return setError('Those credentials were not recognized.');
    await setSession(found.account.id);
    if (!found.account.verified) router.replace('/(auth)/verify');
    else router.replace('/');
  }

  function advance() {
    setError(null);
    if (beat === 'email') {
      if (emailProblem(email)) return setError('Enter the email on your account.');
      return pager.next();
    }
    return signIn();
  }

  return (
    <Stage
      photo={auth.backdrop('return', beat)}
      chapters={auth.chapters}
      active={chapter}
      step={{ index: beat === 'email' ? 0 : 1, count: 2 }}
      copy={auth.copy('return', beat, story)}
      echo={auth.echo('return', beat, story)}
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
          <StageCTA id={beat} {...auth.cta('return', beat, story)} onPress={advance} />
          <StageLink label="Forgot password" onPress={() => router.push('/(auth)/reset')} />
          {beat === 'email' ? <StageLink label="Create an account" onPress={() => router.push('/(auth)/sign-up')} /> : null}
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
        ) : (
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
            autoComplete="password"
            autoCorrect={false}
            secureTextEntry
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={advance}
          />
        )}
      </Beat>
    </Stage>
  );
}
