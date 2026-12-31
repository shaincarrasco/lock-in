import type { NagId } from '../lib/nags.ts'

/**
 * Short lines that push, written for this app. No borrowed quotes, so nobody is misquoted. Nothing about how a body
 * looks, and nothing that makes eating less sound like winning.
 */
export type Tone = 'kind' | 'straight' | 'hard'
export const TONES: { id: Tone; name: string; say: string }[] = [
  { id: 'kind', name: 'Kind', say: 'A small step still counts.' },
  { id: 'straight', name: 'Straight', say: 'You know what to do. Do it.' },
  { id: 'hard', name: 'Tough', say: 'Nobody is coming to do it for you.' },
]
/** `clear` is for when nothing is left, `rest` for a day with no workout. */
export type About = NagId | 'clear' | 'rest'

export const PUSH: Record<Tone, Record<About, string[]>> = {
  kind: {
    workout: [
      'Just start the first set. The rest gets easier.',
      'A short one still counts.',
      'You never have to feel ready. You only have to begin.',
      'Go easy if you need to. Just go.',
    ],
    sleep: ['A good night makes everything else easier.', 'Tired is information, not failure.'],
    weight: ['It is one number on one morning. The trend is what matters.', 'Just data. No verdict.'],
    water: ['One glass. That is all this asks.', 'Your head will thank you in an hour.'],
    food: ['Eat something good. You need the fuel.', 'Logging it is enough. It does not have to be perfect.'],
    stack: ['Ten seconds and it is done.'],
    habits: ['Pick the easiest one first.', 'Two minutes of it counts.', 'Small things, most days. That is the whole trick.'],
    study: ['Open the page. That is the hard part.', 'Ten minutes, then decide.', 'You only have to do the next bit.'],
    tasks: ['Do the small one now and feel lighter.', 'One less thing on your mind.'],
    sore: ['Look after what you worked.', 'Rest is part of it.'],
    mood: ['Any answer is a fine answer.', 'Rough days belong here too.'],
    clear: ['That is a full day. Be proud of it.', 'You looked after yourself today.', 'Enjoy the evening. You earned it.'],
    rest: ['Rest days are where the work sinks in.', 'Nothing to prove today.'],
  },
  straight: {
    workout: [
      'You have never regretted going.',
      'An hour from now it is done.',
      'Go before you talk yourself out of it.',
      'Motivation comes after the warm-up.',
    ],
    sleep: ['Bad sleep makes everything heavier. Track it.', 'Protect tonight. Tomorrow depends on it.'],
    weight: ['Step on, log it, move on.', 'Watch the month, not the morning.'],
    water: ['Drink it now, not later.', 'Thirsty means you are already late.'],
    food: ['You cannot steer what you do not log.', 'Protein first.'],
    stack: ['Take it now, or you will forget.'],
    habits: ['Do it now while you are looking at it.', 'You are what you do on ordinary days.', 'Two minutes. Go.'],
    study: ['Start the timer. Think later.', 'One honest hour beats three with your phone out.', 'Future you has the exam. Help out.'],
    tasks: ['It takes less time than avoiding it.', 'Finish one. Then the next.'],
    sore: ['Five minutes now, or stiff tomorrow.'],
    mood: ['Name it. Then deal with it.'],
    clear: ['Done. Do it again tomorrow.', 'Everything you said you would do, done.', 'This is what a good day looks like.'],
    rest: ['Recover properly. You go again soon.', 'Resting on purpose is training.'],
  },
  hard: {
    workout: [
      'You said you would. So go.',
      'The bar does not care how you feel.',
      'Skipping is also a habit. Break that one.',
      'Get up. Shoes on. Now.',
    ],
    sleep: ['Put the phone down earlier tonight.', 'You cannot outwork no sleep.'],
    weight: ['Step on. It is a number, not a judge.'],
    water: ['Stop reading. Drink.', 'You forgot again. Fix it.'],
    food: ['Skipping meals is not discipline. Eat and log it.', 'If it is not logged, you are guessing.'],
    stack: ['It is right there. Take it.'],
    habits: ['You picked these. Keep your word.', 'No one else will check. That is the point.', 'Do the one you are avoiding.'],
    study: ['Your phone can wait. The exam will not.', 'Sit down. Start. No more planning.', 'You will not feel like it later either.'],
    tasks: ['It has been on the list long enough.', 'Do the one you keep skipping.'],
    sore: ['Look after it, or lose a week to it.'],
    mood: ['Be honest. Nobody is grading it.'],
    clear: ['Good. Tomorrow it starts at zero.', 'You did what you said. That is rare.', 'Done. Now go to bed on time.'],
    rest: ['Rest like you mean it. Then come back.', 'You are not lazy. You are recovering.'],
  },
}
