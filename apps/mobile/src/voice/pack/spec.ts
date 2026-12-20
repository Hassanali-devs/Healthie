/**
 * FLEX Voice pack spec: the single source of truth for every pre-recorded clip.
 * `scripts/build-voice-pack.ts` records each clip once per voice; the app only plays bundled files.
 * Pure TypeScript so Node (generator) and Vitest can import it.
 */
import { EXERCISES } from '@flex/fitness-engine';
import type { Template, VoiceEvent, VoiceFlag, VoicePriority } from '../lines';

export type VoicePackId = 'blaze' | 'nova' | 'sage';

export type VoicePack = {
  id: VoicePackId;
  name: string;
  tagline: string;
  /** OpenAI TTS voice used only by the offline generator. */
  openaiVoice: string;
  instructions: string;
};

export const DEFAULT_VOICE_PACK: VoicePackId = 'blaze';

export const VOICE_PACKS: VoicePack[] = [
  {
    id: 'blaze',
    name: 'Blaze',
    tagline: 'High-energy hype coach',
    openaiVoice: 'ash',
    instructions:
      'You are Blaze, a high-energy male personal trainer on the gym floor. Upbeat, confident, genuinely hyped for the athlete. ' +
      'Punchy pacing, bright tone, a smile in the voice. Land numbers clearly. Natural, never shouty or robotic.',
  },
  {
    id: 'nova',
    name: 'Nova',
    tagline: 'Fierce, upbeat energy',
    openaiVoice: 'coral',
    instructions:
      'You are Nova, a fierce, upbeat female coach leading a training session. Energetic, warm, motivating, crisp delivery. ' +
      'Smile in the voice, quick rhythm, numbers spoken clearly. Natural, never shrill or robotic.',
  },
  {
    id: 'sage',
    name: 'Sage',
    tagline: 'Calm, focused, steady',
    openaiVoice: 'sage',
    instructions:
      'You are Sage, a calm and focused strength coach. Grounded, encouraging, steady pace, quiet confidence. ' +
      'Clear and warm, like a trusted coach beside the athlete. Numbers spoken clearly. Never sleepy or robotic.',
  },
];

export function isVoicePackId(value: unknown): value is VoicePackId {
  return VOICE_PACKS.some((pack) => pack.id === value);
}

type Raw = string | [string, VoiceFlag[]] | [string, VoiceFlag[], VoiceFlag[]];

function pool(key: string, rows: Raw[]): Template[] {
  return rows.map((row, index) => {
    const id = `${key}.${index}`;
    if (typeof row === 'string') return { id, t: row };
    return { id, t: row[0], if: row[1]?.length ? row[1] : undefined, not: row[2] };
  });
}

/* ---------- Static sentence pools (rotated, never repeated until exhausted) ---------- */

export const TAILS = pool('tail', [
  "Let's go!",
  "You've got this.",
  'Strong and steady.',
  'Make it count.',
  'Own it.',
  'Stay locked in.',
  'Light work.',
  "That's what we're here for.",
  'Breathe and drive.',
  'Quality over speed.',
  'Big energy!',
  "Let's get it!",
  'Every rep is a vote for the new you.',
  'Nobody does this for you. You do.',
  'This is where it changes.',
  'I believe in you.',
  'Smooth is fast.',
  'Show me what you got.',
  'Head up, chest proud.',
  'Discipline looks good on you.',
  'One more step forward.',
  'Stay hungry.',
  'This is your hour.',
  'Earn it.',
  'Future you is cheering.',
  'No shortcuts, just work.',
  'Calm mind, strong body.',
  'You were built for this.',
]);

export const POOLS: Record<VoiceEvent, Template[]> = {
  sessionStart: pool('sessionStart', [
    "Let's get to work!",
    'Here we go!',
    'Game time!',
    'Welcome in!',
    'Big session ahead.',
    "Lights on, let's work!",
    "Let's build something today.",
    "You showed up. That's the hardest part.",
    "Let's earn it today.",
    'Time to move!',
    "You and me, let's go.",
    "Deep breath. Let's do this.",
    "New session, new you. Let's go!",
    "Alright, let's get after it!",
  ]),
  introGo: pool('introGo', [
    'Go!',
    'Go time!',
    'And go! Make the first rep clean.',
    "Go! Let's move.",
    "Let's go, first set!",
    'Go go go!',
    'Here we go! Set one.',
    'Go! Set the tone.',
    'Alright, go!',
    'Go! Smooth reps.',
    'Go! Start strong.',
    'And we are live. Go!',
  ]),
  resume: pool('resume', [
    'Welcome back!',
    "We're back in it.",
    'Picking up where we left off.',
    'Good to have you back.',
    "Let's finish what we started.",
    'Back on the floor!',
    "Recharged? Let's go.",
    'Right where we left it.',
    "Let's keep this rolling.",
    "There you are! Let's get back to work.",
  ]),
  setStart: pool('setStart', [
    ['Own every rep.', [], ['hold']],
    'Brace, breathe, go!',
    'Smooth and strong.',
    ['Control the way down.', [], ['hold']],
    'Focus on form first.',
    "Let's go!",
    'Make it count.',
    'Stay tight, stay strong.',
    ['Quality reps only.', [], ['hold']],
    'Here we go!',
    ['Lock it in.', ['hold']],
    ['Breathe through it.', ['hold']],
    ['Stay tight the whole way.', ['hold']],
    ['Hold steady. You own this clock.', ['hold']],
    ['Last set! Empty the tank.', ['lastSet']],
    ['Final set. Make it your best one.', ['lastSet']],
    ['This is the last one. Leave nothing behind.', ['lastSet']],
    ['Last set! Finish like you mean it.', ['lastSet']],
    ['Final set. Everything you have.', ['lastSet']],
    ['First set. Find your groove.', ['firstSet']],
    ['Set the tone.', ['firstSet']],
    ['Dial in your form.', ['firstSet']],
    ['First set! Feel the movement out.', ['firstSet']],
  ]),
  holdHalfway: pool('holdHalfway', [
    'Halfway! Stay tight.',
    'Halfway there, breathe.',
    'Half done. Hold that shape.',
    "That's half. Don't you dare quit.",
    'Halfway! Squeeze everything.',
    "Keep breathing, you're halfway.",
    'Half the hold is done. Stay with me.',
    'Halfway. Steady, steady.',
    "Halfway! You're stronger than this clock.",
    'Fifty percent. Lock in.',
    'Halfway! Shaking means working.',
    'Halfway. Calm face, strong body.',
  ]),
  holdFinal: pool('holdFinal', [
    'Five, four, three, two, one!',
    'Last five! Five, four, three, two, one!',
    'Final five seconds. Hold it! Three, two, one!',
    "Five seconds! Don't drop now.",
    'Almost there! Five, four, three, two, one.',
    'Five left. Stay with me. Three, two, one!',
    'Last stretch! Five, four, three, two, one!',
    'Here we go, final five!',
    'Five more seconds. You own this!',
    'Hold! Five, four, three, two, one.',
  ]),
  workLong: pool('workLong', [
    'Finish strong, then tap done to log it.',
    "Take your time. Tap done when the set's finished.",
    "Still going? Love it. Hit done when you're through.",
    "When that set's done, tap done and log it.",
    "Grinding it out. Tap done when you're finished.",
    "Quality reps. Tap done to log when you're ready.",
    "Don't forget to tap done when you're through.",
    "Keep it clean. Tap done when the set's over.",
    "You're deep in it. Tap done when you're finished.",
    "Strong set. Log it when you're done.",
  ]),
  setDoneConfirm: pool('setDoneConfirm', [
    ['Nice work! Now log how many reps you got.', [], ['hold']],
    ['Set done! How many reps?', [], ['hold']],
    ['Great set! Confirm your numbers.', [], ['hold']],
    ["That's the set! Tell me how many reps.", [], ['hold']],
    ['Boom! Log your reps.', [], ['hold']],
    ['Strong! Now punch in those reps.', [], ['hold']],
    ['Done! Check your weight and reps, then save.', [], ['hold', 'bodyweight']],
    ['In the books. Confirm and save.', [], ['hold']],
    ['Solid! Log it before you forget.', [], ['hold']],
    ['Beautiful. How many reps did you get?', [], ['hold']],
    ['Time! Great hold. Confirm your seconds.', ['hold']],
    ["That's the hold! Save it when you're ready.", ['hold']],
    ["Time's up! Lock in that hold.", ['hold']],
    ['And rest! Beautiful hold. Save it.', ['hold']],
  ]),
  setLogged: pool('setLogged', [
    'Logged! Nice work.',
    'Saved. Another one in the bank.',
    'Great set! Logged.',
    "That's what I like to see.",
    "Logged. You're on fire.",
    'In the books!',
    ['You beat the target. Beast mode.', ['beatTarget']],
    ["Above target! That's what I'm talking about.", ['beatTarget']],
    ['Over the top. Love that.', ['beatTarget']],
    ['Past the target! Incredible.', ['beatTarget']],
    ['You went beyond. Huge.', ['beatTarget']],
    ['Way past the plan. Who are you?', ['beatTarget']],
    ["Right on target. That's great!", ['hitTarget']],
    ['Right in the zone! Perfect set.', ['hitTarget']],
    ['Exactly what we planned. Clean work.', ['hitTarget']],
    ['On the money.', ['hitTarget']],
    ['Target hit! Keep stacking those.', ['hitTarget']],
    ['Perfect execution.', ['hitTarget']],
    ['Honest work. We build from here.', ['missedTarget']],
    ['Every rep counts. Logged and proud.', ['missedTarget']],
    ['Not every set is a record. You still showed up.', ['missedTarget']],
    ["Rest up. Next one's yours.", ['missedTarget']],
    ["Good fight! We'll chase those extra reps next set.", ['missedTarget']],
    ["That's real effort. Respect.", ['missedTarget']],
    ['Heavier than last set! Nice!', ['weightUp']],
    ['You bumped the weight! Strong move.', ['weightUp']],
    ['More weight, same fire. I see you!', ['weightUp']],
    ["Heavier weight? That's progress!", ['weightUp']],
    ['More than last set! Progress!', ['repsUp']],
    ['You beat your last set!', ['repsUp']],
    ["Up from your last set. Let's go!", ['repsUp']],
    ['That exercise is done! Crushed it.', ['exerciseDone']],
    ["That's a wrap on this one!", ['exerciseDone']],
    ['Every set, done. Proud of you.', ['exerciseDone']],
    ['Finished. On to the next challenge!', ['exerciseDone']],
  ]),
  restStart: pool('restStart', [
    'Breathe.',
    'Shake it out.',
    'Sip some water.',
    'Slow breaths, in through the nose.',
    'Bring that heart rate down.',
    'Stay loose.',
    'Recover well.',
    'Shake it off. We go again.',
  ]),
  rest10s: pool('rest10s', [
    'Ten seconds. Get set.',
    'Ten seconds! Hands ready.',
    'Ten left. Get in position.',
    'Ten seconds. Lock in.',
    'Ten seconds. Big breath.',
    'Ten more. Get your grip.',
    'Ten seconds out. Focus up.',
    'Ten seconds! Here we go again.',
    'Final ten. Get your mind right.',
    'Ten seconds. Next set is coming.',
  ]),
  restGo: pool('restGo', [
    'Back to it!',
    "Rest's over!",
    'Go time!',
    'Up you get!',
    "Let's go!",
    "And we're back.",
    'Time!',
    'Here we go!',
    'Break is over. Attack it.',
    ['Last set! Give it everything.', ['lastSet']],
    ['Final set! Make it count.', ['lastSet']],
    ['Last one. Finish like a champion.', ['lastSet']],
    ['Final set. Everything left, right now.', ['lastSet']],
    ['New exercise!', ['firstSet']],
    ['On to the next one!', ['firstSet']],
    ["Fresh exercise, let's go!", ['firstSet']],
  ]),
  restSkipped: pool('restSkipped', [
    'Hungry. I like it.',
    "No rest? Let's go!",
    'Skipping rest? Beast.',
    'Straight back in! Respect.',
    'Look at you, ready already.',
    "Feeling good? Let's ride it.",
    "Don't need the full rest? Okay, champ.",
    'Right back to it. Love the energy.',
    "Impatient. That's my kind of athlete.",
    "Rest is for later. Let's go!",
  ]),
  exerciseChange: pool('exerciseChange', [
    "Set up when you're ready.",
    "Let's get it.",
    'Fresh muscles, fresh energy.',
    "Tap start when you're set.",
    "Let's own it.",
    'New challenge. Bring it.',
  ]),
  exerciseSwapped: pool('exerciseSwapped', [
    "Swapped. Same plan, let's work.",
    'Good call.',
    "Switched. Let's make it count.",
    'Got it. Same energy.',
    "Swap done. Let's go.",
    'Adjust and attack.',
    'Smart swap.',
    "New move. Let's roll.",
  ]),
  allSetsDone: pool('allSetsDone', [
    "That's every set! Hit review summary to lock it in.",
    'All sets done! What a session. Review your summary.',
    'You did it! Every set logged.',
    'Workout complete! Tap review to save it.',
    "That's the last set! Incredible work today.",
    'Done and dusted! Check your summary.',
    "Every set, finished. That's discipline.",
    'Boom! Session complete. Go save it.',
    "That's all of it! You crushed it.",
    'Finished! Take a breath, then review your summary.',
  ]),
  sessionFinish: pool('sessionFinish', [
    "That's a wrap!",
    'Recover well.',
    'Hydrate and refuel!',
    'All heart.',
    'Proud of you.',
    'See you next session.',
    "Tomorrow you'll thank yourself.",
    "That's how it's done.",
    'Go eat, sleep, and grow.',
    'Great work today.',
  ]),
  unmuted: pool('unmuted', [
    "I'm back!",
    'Coach is back on.',
    "Voice on. Let's go!",
    "Back in your ear. Let's work.",
    "I'm here. Let's keep going.",
    'Missed me? Back to work.',
  ]),
  runCountdown: pool('runCountdown', [
    'Three, two, one!',
    'Ready? Three, two, one!',
    'Here we go. Three, two, one!',
    'Get set. Three, two, one!',
    'On your marks. Three, two, one!',
    'Deep breath. Three, two, one!',
  ]),
  runStart: pool('runStart', [
    'Run started! Settle into your pace.',
    "We're off! Relax the shoulders, light feet.",
    "Let's run! Find your rhythm first.",
    ["And we're moving! Easy first kilometer.", [], ['mi']],
    ["And we're moving! Easy first mile.", ['mi']],
    'Here we go! Smooth and steady.',
    "Run's on! Breathe easy, build into it.",
    'Go! Start comfortable, finish strong.',
    "Let's hit the road. I'll call your splits.",
    ["Treadmill's rolling! Find your rhythm.", ['indoor']],
    ["Indoor run, let's go! Eyes up, stay tall.", ['indoor']],
  ]),
  runResume: pool('runResume', [
    'Welcome back! Your run is still going.',
    "We're still running! Keep moving.",
    "Back with you. Let's keep it going.",
    "Run's still live. Keep it up.",
    "Still here, still running. Let's go!",
  ]),
  kmSplit: pool('kmSplit', [
    ['Faster than your last one!', ['fasterSplit']],
    ["You're speeding up!", ['fasterSplit']],
    ["That's quicker, nice!", ['fasterSplit']],
    ['Negative split!', ['fasterSplit']],
    ['A bit slower. Stay relaxed.', ['slowerSplit']],
    ["Hold your form, you've got this.", ['slowerSplit']],
    ['Breathe, find the rhythm again.', ['slowerSplit']],
    ['First one done! Now settle in.', ['firstKm']],
    ["That's the warm-up.", ['firstKm']],
    ['Great start.', ['firstKm']],
  ]),
  paceDrop: pool('paceDrop', [
    'Pace is drifting. Shorten your stride, quick feet.',
    'Little slower now. Pump the arms.',
    'Stay with it! Pick up the cadence.',
    'Dig in a bit. Drive those arms.',
    "You're slowing, that's okay. Breathe and lift.",
    "Find that rhythm again. You've got more.",
    "Tall posture, quick feet. Let's bring it back.",
    'Hang in there. Push a little.',
  ]),
  paceUp: pool('paceUp', [
    "You're flying! Nice pace.",
    'Picking it up, I see you!',
    "That's a strong pace. Hold it!",
    'Feeling good? It shows.',
    "Speed's up! Stay smooth.",
    'Look at you go! Great rhythm.',
    'Love this pace. Keep it controlled.',
    'Faster and smoother. Beautiful.',
  ]),
  timeMilestone: pool('timeMilestone', [
    "You're doing amazing.",
    'Keep that rhythm.',
    'Great work.',
    'Stay relaxed.',
    "That's commitment.",
    "You're stronger than you think.",
    'Check your breathing, shoulders loose.',
    'Every minute counts.',
    'Water when you can, keep moving.',
  ]),
  goalHalfway: pool('goalHalfway', [
    'Halfway to your goal!',
    "That's halfway!",
    'Half done. The second half is all heart.',
    'Halfway! You have more in you.',
    'Fifty percent! Keep it steady.',
    "Halfway there. Let's bring it home.",
  ]),
  goalReached: pool('goalReached', [
    'Goal reached! Keep going or call it.',
    "That's your goal! You did it!",
    'Goal smashed!',
    'Mission accomplished.',
    'You hit your goal! Incredible.',
    "That's the goal! Proud of you.",
  ]),
  runPause: pool('runPause', [
    'Paused. Catch your breath.',
    'Run paused. Take a moment.',
    "Paused. Resume when you're ready.",
    "Taking a breather. I'll wait.",
    'Paused. Shake it out.',
    "Run's on hold. Hit resume to keep going.",
  ]),
  runResumed: pool('runResumed', [
    "And we're back! Ease into it.",
    'Resumed! Find your rhythm.',
    "Let's go again!",
    'Back on the move. Smooth and steady.',
    "Running again! Let's finish strong.",
    'Resumed. Light feet, tall chest.',
  ]),
  runFinish: pool('runFinish', [
    'Run complete!',
    "That's a wrap!",
    'Done! Great run.',
    'Run saved!',
    'Finished! Stretch it out.',
    'What a run!',
    'Done. Hydrate and celebrate.',
  ]),
  runPhase: pool('runPhase', [
    ['Warm up. Nice and easy.', ['phase:warmup']],
    ["Let's warm up. Keep it relaxed.", ['phase:warmup']],
    ['Walk. Catch your breath.', ['phase:walk']],
    ['Walking now. Shoulders loose.', ['phase:walk']],
    ['Start jogging. Slow is fine.', ['phase:jog']],
    ['Jog time! Easy steps.', ['phase:jog']],
    ['Easy pace. You should be able to talk.', ['phase:easy']],
    ['Ease in. Relaxed and light.', ['phase:easy']],
    ['Pick it up to a steady pace.', ['phase:steady']],
    ['Steady now. Hold this rhythm.', ['phase:steady']],
    ['Tempo pace. Comfortably hard.', ['phase:tempo']],
    ['Tempo! Strong and controlled.', ['phase:tempo']],
    ['Push now! Run hard.', ['phase:hard']],
    ['Go fast! Quick feet.', ['phase:hard']],
    ['Sprint! Everything you have!', ['phase:sprint']],
    ['Sprint now! Go, go, go!', ['phase:sprint']],
    ['Uphill! Drive your knees.', ['phase:uphill']],
    ['Climb! Short, strong steps.', ['phase:uphill']],
    ['Walk back down. Breathe.', ['phase:downhill']],
    ['Top work. Walk it down.', ['phase:downhill']],
    ['Slow down. Recover.', ['phase:recover']],
    ['Back off now. Let your breathing settle.', ['phase:recover']],
    ['Stride! Fast and relaxed.', ['phase:stride']],
    ['Quick feet now! Stay smooth.', ['phase:stride']],
    ['Last push! Finish strong.', ['phase:strong']],
    ['Bring it home! Strong finish.', ['phase:strong']],
    ['Incline up. Lean in a little.', ['phase:incline']],
    ['Time to climb. Short steps.', ['phase:incline']],
    ['Cool down. You earned it.', ['phase:cooldown']],
    ['Hard part done. Walk it out.', ['phase:cooldown']],
    ['Easy.', ['phase:easy', 'brief']],
    ['Steady.', ['phase:steady', 'brief']],
    ['Fast!', ['phase:sprint', 'brief']],
  ]),
  runPaceFast: pool('runPaceFast', [
    'A touch fast for this part. Ease off a little.',
    "Bit quick. Let it settle, you'll need it later.",
    'Slow it down a notch. This one is about control.',
    'Easy does it. Back off slightly.',
  ]),
  runPaceSlow: pool('runPaceSlow', [
    'Pick it up a little.',
    'A little more pace here. Quick feet.',
    "You've got more. Lift it a touch.",
    'Push a bit. Drive the arms.',
  ]),
  runPaceOn: pool('runPaceOn', [
    'Right on pace.',
    "That's the pace. Hold it there.",
    'Spot on. Keep it right there.',
  ]),
  runHrHigh: pool('runHrHigh', [
    'Your heart rate is high. Ease off and walk for a minute.',
    "Heart rate's up there. Slow to a walk and let it come down.",
    "Let's bring the heart rate down. Walk for a minute.",
  ]),
  runWalking: pool('runWalking', [
    "Ease back into a jog when you're ready.",
    "Take your time. Jog again when you've got your breath.",
    "When you're ready, back to an easy jog.",
  ]),
  runWalkNow: pool('runWalkNow', [
    'Walk now. The recovery counts.',
    'This part is a walk. Save it for the next one.',
    'Walk it out. Recovery is part of the plan.',
  ]),
  runAutoPause: pool('runAutoPause', [
    "Looks like you've stopped. I've paused your run.",
    "You've stopped, so I paused the clock.",
    "Paused while you're stopped.",
  ]),
  runAutoResume: pool('runAutoResume', [
    'Moving again. Run resumed.',
    "And you're off. Run resumed.",
    "Back on the move. I've resumed your run.",
  ]),
  runVehicle: pool('runVehicle', [
    "Looks like you're in a vehicle. Your run is paused. Finish it when you're ready.",
    "That's too fast for running. I've paused your run.",
  ]),
  runStillThere: pool('runStillThere', [
    'Still running? Finish your run when you are done.',
    "Your run is still open. Finish it when you're done.",
  ]),
  runSafety: pool('runSafety', [
    'If you feel chest pain, dizziness or unusual breathlessness, stop and walk.',
  ]),
  runWorkoutDone: pool('runWorkoutDone', [
    "That's the whole workout! Finish when you're ready.",
    'Workout done! Keep moving or call it.',
    'Every part, done. Brilliant running.',
  ]),
};

/* ---------- Event behaviour ---------- */

export type EventSpec = {
  /** `hype` events are skipped entirely in "Essentials only" mode. */
  kind: 'essential' | 'hype';
  priority: VoicePriority;
  /**
   * Where the rotated sentence sits relative to the fact clips.
   * `pool: 'essential'` keeps the sentence in essentials mode; `'hype'` keeps only flagged (informative) sentences.
   */
  order: 'poolFirst' | 'factFirst';
  pool: 'essential' | 'hype';
  /** Append a shared tail sometimes when the event's own pool has nothing for this context. */
  tails?: boolean;
};

export const EVENTS: Record<VoiceEvent, EventSpec> = {
  sessionStart: { kind: 'essential', priority: 'normal', order: 'poolFirst', pool: 'essential' },
  introGo: { kind: 'essential', priority: 'normal', order: 'poolFirst', pool: 'essential' },
  resume: { kind: 'essential', priority: 'normal', order: 'poolFirst', pool: 'essential' },
  setStart: { kind: 'essential', priority: 'critical', order: 'factFirst', pool: 'hype' },
  holdHalfway: { kind: 'hype', priority: 'hype', order: 'poolFirst', pool: 'essential' },
  holdFinal: { kind: 'essential', priority: 'critical', order: 'poolFirst', pool: 'essential' },
  workLong: { kind: 'hype', priority: 'hype', order: 'poolFirst', pool: 'essential' },
  setDoneConfirm: { kind: 'essential', priority: 'normal', order: 'poolFirst', pool: 'essential' },
  setLogged: { kind: 'hype', priority: 'normal', order: 'factFirst', pool: 'essential' },
  restStart: { kind: 'essential', priority: 'normal', order: 'factFirst', pool: 'hype' },
  rest10s: { kind: 'essential', priority: 'normal', order: 'poolFirst', pool: 'essential' },
  restGo: { kind: 'essential', priority: 'critical', order: 'poolFirst', pool: 'essential' },
  restSkipped: { kind: 'hype', priority: 'hype', order: 'poolFirst', pool: 'essential' },
  exerciseChange: { kind: 'essential', priority: 'normal', order: 'factFirst', pool: 'hype' },
  exerciseSwapped: { kind: 'essential', priority: 'normal', order: 'poolFirst', pool: 'essential' },
  allSetsDone: { kind: 'essential', priority: 'normal', order: 'poolFirst', pool: 'essential' },
  sessionFinish: { kind: 'essential', priority: 'critical', order: 'factFirst', pool: 'essential' },
  unmuted: { kind: 'essential', priority: 'critical', order: 'poolFirst', pool: 'essential' },
  runCountdown: { kind: 'essential', priority: 'critical', order: 'poolFirst', pool: 'essential' },
  runStart: { kind: 'essential', priority: 'normal', order: 'poolFirst', pool: 'essential' },
  runResume: { kind: 'essential', priority: 'normal', order: 'poolFirst', pool: 'essential' },
  kmSplit: { kind: 'essential', priority: 'normal', order: 'factFirst', pool: 'hype', tails: true },
  paceDrop: { kind: 'hype', priority: 'hype', order: 'poolFirst', pool: 'essential' },
  paceUp: { kind: 'hype', priority: 'hype', order: 'poolFirst', pool: 'essential' },
  timeMilestone: { kind: 'hype', priority: 'hype', order: 'factFirst', pool: 'essential' },
  goalHalfway: { kind: 'essential', priority: 'normal', order: 'poolFirst', pool: 'essential' },
  goalReached: { kind: 'essential', priority: 'critical', order: 'poolFirst', pool: 'essential' },
  runPause: { kind: 'essential', priority: 'critical', order: 'poolFirst', pool: 'essential' },
  runResumed: { kind: 'essential', priority: 'critical', order: 'poolFirst', pool: 'essential', tails: true },
  runFinish: { kind: 'essential', priority: 'critical', order: 'poolFirst', pool: 'essential' },
  runPhase: { kind: 'essential', priority: 'critical', order: 'poolFirst', pool: 'essential' },
  runWorkoutDone: { kind: 'essential', priority: 'critical', order: 'poolFirst', pool: 'essential' },
  runPaceFast: { kind: 'essential', priority: 'normal', order: 'poolFirst', pool: 'essential' },
  runPaceSlow: { kind: 'essential', priority: 'normal', order: 'poolFirst', pool: 'essential' },
  runPaceOn: { kind: 'hype', priority: 'hype', order: 'poolFirst', pool: 'essential' },
  runHrHigh: { kind: 'essential', priority: 'critical', order: 'poolFirst', pool: 'essential' },
  runWalking: { kind: 'essential', priority: 'normal', order: 'poolFirst', pool: 'essential' },
  runWalkNow: { kind: 'essential', priority: 'normal', order: 'poolFirst', pool: 'essential' },
  runAutoPause: { kind: 'essential', priority: 'critical', order: 'poolFirst', pool: 'essential' },
  runAutoResume: { kind: 'essential', priority: 'critical', order: 'poolFirst', pool: 'essential' },
  runVehicle: { kind: 'essential', priority: 'critical', order: 'poolFirst', pool: 'essential' },
  runStillThere: { kind: 'essential', priority: 'critical', order: 'poolFirst', pool: 'essential' },
  runSafety: { kind: 'essential', priority: 'critical', order: 'poolFirst', pool: 'essential' },
};

/* ---------- Fact clips: whole phrases for common values, building blocks for the rest ---------- */

export const LIMITS = {
  maxSets: 10,
  repsClips: 50,
  kmClips: 50,
  holdMin: 10,
  holdMax: 120,
  restMin: 15,
  restMax: 300,
} as const;

/** Rep ranges recorded as whole phrases ("8 to 12 reps."); anything else is stitched from numbers. */
export const TARGET_RANGES: [number, number][] = (() => {
  const seen = new Set<string>();
  const ranges: [number, number][] = [];
  const add = (low: number, high: number) => {
    const key = `${low}.${high}`;
    if (low > 0 && high >= low && !seen.has(key)) {
      seen.add(key);
      ranges.push([low, high]);
    }
  };
  for (const exercise of EXERCISES) if (exercise.measure !== 'seconds') add(exercise.repLow, exercise.repHigh);
  for (const [low, high] of [
    [3, 5],
    [4, 6],
    [5, 5],
    [6, 8],
    [8, 10],
    [10, 12],
    [15, 20],
    [8, 8],
    [10, 10],
    [12, 12],
    [15, 15],
    [20, 20],
  ] as const)
    add(low, high);
  return ranges;
})();

export const WORDS: Record<string, string> = {
  'w.set': 'Set',
  'w.of': 'of',
  'w.to': 'to',
  'w.reps': 'reps.',
  'w.seconds': 'seconds.',
  'w.minute': 'minute.',
  'w.minutes': 'minutes.',
  'w.hour': 'hour',
  'w.hours': 'hours',
  'w.and': 'and',
  'w.kilos': 'kilos.',
  'w.pounds': 'pounds.',
  'w.point': 'point',
  'w.oh': 'oh',
  'w.flat': 'flat',
  'w.pace': 'pace.',
  'w.averagePace': 'average pace.',
  'w.rest': 'Rest',
  'w.kilometer': 'kilometer.',
  'w.kilometers': 'kilometers.',
  'w.kilometerWord': 'Kilometer',
  'w.mile': 'mile.',
  'w.miles': 'miles.',
  'w.mileWord': 'Mile',
  'w.thisExercise': 'This exercise.',
  'w.nextExercise': 'Next exercise.',
  'w.firstUp': 'First up,',
  'w.toGo': 'to go.',
  'w.in': 'in',
  'w.soFar': 'so far.',
  'w.goal': "Today's goal:",
  'w.speed': 'Speed',
  'w.incline': 'Incline',
  'w.setsInBooks': 'sets in the books.',
  'w.sets': 'sets.',
  'w.holdFor': 'Hold for',
  'w.moreThanLast': 'more than last set!',
};

function restPhrase(seconds: number): string {
  if (seconds < 120) return `Rest ${seconds} seconds.`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (!rest) return `Rest ${minutes} minutes.`;
  if (rest === 30) return `Rest ${minutes} and a half minutes.`;
  return `Rest ${minutes} minutes ${rest}.`;
}

const HUNDREDS = ['', 'one hundred', 'two hundred', 'three hundred', 'four hundred', 'five hundred', 'six hundred', 'seven hundred', 'eight hundred', 'nine hundred'];

function buildFactClips(): Record<string, string> {
  const clips: Record<string, string> = { ...WORDS };
  for (let n = 0; n <= 100; n += 1) clips[`n.${n}`] = String(n);
  for (let h = 1; h <= 9; h += 1) clips[`n.h${h}`] = HUNDREDS[h]!;
  for (let total = 1; total <= LIMITS.maxSets; total += 1) {
    clips[`sets.${total}`] = `${total} ${total === 1 ? 'set' : 'sets'}.`;
    for (let set = 1; set <= total; set += 1) clips[`setOf.${set}.${total}`] = `Set ${set} of ${total}.`;
  }
  for (const [low, high] of TARGET_RANGES) clips[`target.${low}.${high}`] = low === high ? `${low} reps.` : `${low} to ${high} reps.`;
  for (let s = LIMITS.holdMin; s <= LIMITS.holdMax; s += 5) clips[`hold.${s}`] = `Hold for ${s} seconds.`;
  for (let s = LIMITS.restMin; s <= LIMITS.restMax; s += 15) clips[`rest.${s}`] = restPhrase(s);
  for (let km = 1; km <= LIMITS.kmClips; km += 1) clips[`km.${km}`] = `Kilometer ${km}.`;
  for (let mi = 1; mi <= LIMITS.kmClips; mi += 1) clips[`mi.${mi}`] = `Mile ${mi}.`;
  for (let n = 1; n <= LIMITS.repsClips; n += 1) clips[`reps.${n}`] = `${n} ${n === 1 ? 'rep' : 'reps'}!`;
  for (let s = 5; s <= LIMITS.holdMax; s += 5) clips[`secs.${s}`] = `${s} seconds!`;
  for (let n = 1; n <= 10; n += 1) clips[`more.${n}`] = `That's ${n} more than last set!`;
  for (const exercise of EXERCISES) {
    clips[`ex.${exercise.id}`] = `${exercise.name}.`;
    clips[`next.${exercise.id}`] = `Next up, ${exercise.name.charAt(0).toLowerCase()}${exercise.name.slice(1)}.`;
  }
  return clips;
}

export const FACT_CLIPS = buildFactClips();

/** Every clip id the app may ask for, mapped to the text recorded for it. */
export const ALL_CLIPS: Record<string, string> = (() => {
  const all: Record<string, string> = { ...FACT_CLIPS };
  for (const template of [...TAILS, ...Object.values(POOLS).flat()]) all[template.id] = template.t;
  return all;
})();

export function hasClip(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(ALL_CLIPS, id);
}
