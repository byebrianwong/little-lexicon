import type { CatalogEntry } from '@/features/feed/wordOrder';
import { word } from '@/stories/fixtures';
import type { WordContent, WordSchedule } from '@/lib/types';
import {
  DEFAULT_ACTION,
  pickReminderWords,
  reminderContent,
  reminderTimes,
  reminderTarget,
  updateHistory,
  type ReminderPickInput,
} from './wordReminders';

// Ten words per tier, ids 1-10 at tier 1, 11-20 at tier 2, and so on.
const CATALOG: CatalogEntry[] = Array.from({ length: 50 }, (_, i) => ({
  wordId: i + 1,
  difficultyTier: Math.floor(i / 10) + 1,
  frequencyRank: i + 1,
}));

function schedule(wordId: number, due: string, extra: Partial<WordSchedule> = {}): WordSchedule {
  return { wordId, due, isKnown: false, isSuspended: false, ...extra };
}

function input(over: Partial<ReminderPickInput> = {}): ReminderPickInput {
  return {
    catalog: CATALOG,
    schedules: [],
    saved: [],
    levelEstimate: 3,
    recent: [],
    days: 9,
    seed: 42,
    ...over,
  };
}

describe('pickReminderWords', () => {
  it('shows new words every day when nothing is started', () => {
    const picks = pickReminderWords(input());
    expect(picks).toHaveLength(9);
    expect(picks.every((p) => p.kind === 'new')).toBe(true);
    expect(new Set(picks.map((p) => p.wordId)).size).toBe(9);
  });

  it('shows a new word every third day and learning words, soonest due first, otherwise', () => {
    const schedules = [
      schedule(5, '2026-12-10T00:00:00Z'),
      schedule(3, '2026-12-01T00:00:00Z'),
      schedule(4, '2026-12-05T00:00:00Z'),
      schedule(6, '2026-12-20T00:00:00Z'),
      schedule(7, '2026-12-21T00:00:00Z'),
      schedule(8, '2026-12-22T00:00:00Z'),
    ];
    const picks = pickReminderWords(input({ schedules, days: 6 }));
    expect(picks.map((p) => p.kind)).toEqual([
      'learning',
      'learning',
      'new',
      'learning',
      'learning',
      'new',
    ]);
    expect(picks.filter((p) => p.kind === 'learning').map((p) => p.wordId)).toEqual([3, 4, 5, 6]);
  });

  it('never offers a started word as new, and skips known and suspended words', () => {
    const schedules = [
      schedule(1, '2026-12-01T00:00:00Z', { isKnown: true }),
      schedule(2, '2026-12-01T00:00:00Z', { isSuspended: true }),
      schedule(3, '2026-12-01T00:00:00Z'),
    ];
    const picks = pickReminderWords(input({ schedules, days: 20 }));
    const ids = picks.map((p) => p.wordId);
    expect(ids).not.toContain(1);
    expect(ids).not.toContain(2);
    expect(picks.filter((p) => p.wordId === 3)).toEqual([{ wordId: 3, kind: 'learning' }]);
  });

  it('fills with new words once the learning words run out', () => {
    const picks = pickReminderWords(input({ schedules: [schedule(3, '2026-12-01T00:00:00Z')] }));
    expect(picks[0]).toEqual({ wordId: 3, kind: 'learning' });
    expect(picks.slice(1).every((p) => p.kind === 'new')).toBe(true);
    expect(picks).toHaveLength(9);
  });

  it('offers saved words that are not started first among new words, oldest save first', () => {
    const picks = pickReminderWords(
      input({ saved: [40, 12, 3], schedules: [schedule(3, '2026-12-01T00:00:00Z')] }),
    );
    const fresh = picks.filter((p) => p.kind === 'new').map((p) => p.wordId);
    expect(fresh.slice(0, 2)).toEqual([40, 12]);
  });

  it('avoids words recent reminders showed', () => {
    const picks = pickReminderWords(
      input({ recent: [3, 40], saved: [40], schedules: [schedule(3, '2026-12-01T00:00:00Z')] }),
    );
    const ids = picks.map((p) => p.wordId);
    expect(ids).not.toContain(3);
    expect(ids).not.toContain(40);
  });

  it('ignores words that are not in the collection', () => {
    const picks = pickReminderWords(
      input({ saved: [999], schedules: [schedule(998, '2026-12-01T00:00:00Z')] }),
    );
    expect(picks.map((p) => p.wordId)).not.toContain(998);
    expect(picks.map((p) => p.wordId)).not.toContain(999);
  });

  it('stops when the collection runs out', () => {
    const picks = pickReminderWords(input({ catalog: CATALOG.slice(0, 2), days: 5 }));
    expect(picks).toHaveLength(2);
  });

  it('is the same for the same seed', () => {
    expect(pickReminderWords(input())).toEqual(pickReminderWords(input()));
  });
});

describe('reminderContent', () => {
  const sample = word('sycophant');

  it('titles the notification with the word and puts the definition and an example in the body', () => {
    const c = reminderContent(sample, 'new', 0);
    const sense = sample.senses[0]!;
    const definition = sense.plainLanguageDefinition ?? sense.definition;
    expect(c.title).toBe('sycophant');
    expect(c.subtitle).toBe('New word');
    expect(c.body).toBe(`(${sample.partOfSpeech}) ${definition}\n“${sense.examples[0]!.text}”`);
  });

  it('labels a learning word and varies its example by visit', () => {
    const examples = sample.senses[0]!.examples;
    expect(examples.length).toBeGreaterThan(1);
    const c = reminderContent(sample, 'learning', 1);
    expect(c.subtitle).toBe('From your words');
    expect(c.body).toContain(examples[1]!.text);
  });

  it('leaves out what the word does not have', () => {
    const bare: WordContent = {
      ...sample,
      partOfSpeech: null,
      senses: [{ ...sample.senses[0]!, plainLanguageDefinition: null, examples: [] }],
    };
    expect(reminderContent(bare, 'new', 0).body).toBe(sample.senses[0]!.definition);
  });

  it('shortens a very long example at a word boundary', () => {
    const long = 'word '.repeat(60).trim();
    const withLong: WordContent = {
      ...sample,
      senses: [
        {
          ...sample.senses[0]!,
          examples: [{ exampleId: 1, text: long, audioUrl: null, clozeTarget: null }],
        },
      ],
    };
    const exampleLine = reminderContent(withLong, 'new', 0).body.split('\n')[1]!;
    expect(exampleLine.length).toBeLessThanOrEqual(182);
    expect(exampleLine.endsWith('word…”')).toBe(true);
  });
});

describe('reminderTimes', () => {
  it('starts today when the hour is still ahead', () => {
    const now = new Date(2026, 11, 6, 8, 30);
    const times = reminderTimes(19, now, 3);
    expect(times.map((t) => [t.getDate(), t.getHours(), t.getMinutes()])).toEqual([
      [6, 19, 0],
      [7, 19, 0],
      [8, 19, 0],
    ]);
  });

  it('starts tomorrow when the hour has passed', () => {
    const now = new Date(2026, 11, 6, 19, 0);
    expect(reminderTimes(19, now, 1)[0]!.getDate()).toBe(7);
  });

  it('crosses month ends and clamps the hour', () => {
    const now = new Date(2026, 11, 31, 23, 30);
    const [first] = reminderTimes(30, now, 1);
    expect([first!.getFullYear(), first!.getMonth(), first!.getDate(), first!.getHours()]).toEqual([
      2027, 0, 1, 23,
    ]);
  });
});

describe('updateHistory', () => {
  const now = new Date('2026-12-06T12:00:00Z');

  it('adds reminders that have fired, newest first, and drops the rest of the plan', () => {
    const plan = [
      { at: '2026-12-04T09:00:00Z', wordId: 1 },
      { at: '2026-12-05T09:00:00Z', wordId: 2 },
      { at: '2026-12-07T09:00:00Z', wordId: 3 },
    ];
    expect(updateHistory([9, 8], plan, now)).toEqual([2, 1, 9, 8]);
  });

  it('keeps each word once and at most max words', () => {
    const plan = [{ at: '2026-12-05T09:00:00Z', wordId: 8 }];
    expect(updateHistory([9, 8, 7], plan, now, 3)).toEqual([8, 9, 7]);
    expect(updateHistory([9, 8, 7], plan, now, 2)).toEqual([8, 9]);
  });
});

describe('reminderTarget', () => {
  it('opens the word on a tap', () => {
    expect(reminderTarget(DEFAULT_ACTION, { wordId: 12 })).toEqual({ wordId: 12, action: null });
  });

  it('passes the button tapped to the word page', () => {
    expect(reminderTarget('save', { wordId: 12 })).toEqual({ wordId: 12, action: 'save' });
    expect(reminderTarget('hear', { wordId: 12 })).toEqual({ wordId: 12, action: 'hear' });
  });

  it('ignores other notifications and unknown actions', () => {
    expect(reminderTarget(DEFAULT_ACTION, {})).toBeNull();
    expect(reminderTarget(DEFAULT_ACTION, null)).toBeNull();
    expect(reminderTarget(DEFAULT_ACTION, { wordId: '12' })).toBeNull();
    expect(reminderTarget('other', { wordId: 12 })).toBeNull();
  });
});
