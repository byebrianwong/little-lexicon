// What the daily reminder says. Each day's notification carries one word, its
// part of speech, definition and an example sentence, instead of a generic
// "time to practise" line. Pure and unit tested; src/lib/notifications.ts
// schedules the result and refresh.ts gathers the inputs.
//
// Local notifications are fixed when they are scheduled, so the app schedules
// one dated notification per day for the next REMINDER_DAYS days, each with
// its own word, and replaces the batch whenever it opens.
//
// The mix: two days in every three show a word the learner has started
// (soonest due first, so the reminder lands on words about to be forgotten),
// and the third shows a new word. A new learner with nothing started gets new
// words every day. New words are saved words not yet started, oldest save
// first, then a draw weighted toward the learner's tier (features/feed).

import { orderFeed, type CatalogEntry } from '@/features/feed/wordOrder';
import { pickExample } from '@/lib/examples';
import type { WordContent, WordSchedule } from '@/lib/types';

/** How many days ahead to schedule. iOS keeps at most 64 pending notifications per app. */
export const REMINDER_DAYS = 30;

/** Every REMINDER_NEW_EVERY-th day shows a new word. */
export const REMINDER_NEW_EVERY = 3;

/** How many past reminder words to avoid repeating. */
export const REMINDER_HISTORY = 30;

export type ReminderKind = 'learning' | 'new';

export interface ReminderPick {
  wordId: number;
  kind: ReminderKind;
}

export interface ReminderPickInput {
  /** Every word in the collection. */
  catalog: readonly CatalogEntry[];
  /** Words with a review schedule: started, or marked known. */
  schedules: readonly WordSchedule[];
  /** Saved words, oldest save first. */
  saved: readonly number[];
  levelEstimate: number | null;
  /** Words recent reminders showed, which are not shown again yet. */
  recent: readonly number[];
  days: number;
  seed: number;
}

/**
 * One word per day for `days` days, all different. Fewer when the collection
 * runs out.
 */
export function pickReminderWords(input: ReminderPickInput): ReminderPick[] {
  const inCatalog = new Set(input.catalog.map((e) => e.wordId));
  const recent = new Set(input.recent);
  const started = new Set(input.schedules.map((s) => s.wordId));

  const learning = input.schedules
    .filter((s) => !s.isKnown && !s.isSuspended && inCatalog.has(s.wordId))
    .filter((s) => !recent.has(s.wordId))
    .sort((a, b) => Date.parse(a.due) - Date.parse(b.due) || a.wordId - b.wordId)
    .map((s) => s.wordId);

  const savedNew = input.saved.filter(
    (id) => inCatalog.has(id) && !started.has(id) && !recent.has(id),
  );
  const drawn = orderFeed({
    catalog: input.catalog,
    exclude: new Set([...started, ...recent, ...savedNew]),
    levelEstimate: input.levelEstimate,
    seed: input.seed,
    limit: input.days,
  });
  const fresh = [...new Set([...savedNew, ...drawn])];

  const out: ReminderPick[] = [];
  let l = 0;
  let n = 0;
  for (let day = 0; day < input.days; day++) {
    const wantNew = day % REMINDER_NEW_EVERY === REMINDER_NEW_EVERY - 1;
    const haveLearning = l < learning.length;
    const haveNew = n < fresh.length;
    if (!haveLearning && !haveNew) break;
    if ((wantNew && haveNew) || !haveLearning) {
      out.push({ wordId: fresh[n++]!, kind: 'new' });
    } else {
      out.push({ wordId: learning[l++]!, kind: 'learning' });
    }
  }
  return out;
}

export interface ReminderContent {
  title: string;
  /** A short line above the body: the app name's neighbour on Android, under the title on iOS. */
  subtitle: string;
  body: string;
}

/** Longest example sentence, in characters, before it is shortened. */
const MAX_EXAMPLE = 180;

function shorten(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/**
 * The notification for one word: the word as the title, then the part of
 * speech and definition, then an example. A new word shows the example a
 * session first shows (visit 0); a word being learned shows one chosen by
 * `visit`, so repeat reminders vary.
 */
export function reminderContent(
  word: WordContent,
  kind: ReminderKind,
  visit: number,
): ReminderContent {
  const sense = word.senses[0];
  const definition = sense?.plainLanguageDefinition ?? sense?.definition ?? '';
  const example = pickExample(sense?.examples ?? [], kind === 'new' ? 0 : visit);
  const lines = [word.partOfSpeech ? `(${word.partOfSpeech}) ${definition}` : definition];
  if (example) lines.push(`“${shorten(example.text, MAX_EXAMPLE)}”`);
  return {
    title: word.headword,
    subtitle: kind === 'new' ? 'New word' : 'From your words',
    body: lines.join('\n'),
  };
}

/**
 * When each reminder fires: `hour`:00 local time on each of the next `days`
 * days, starting today if that time is still ahead. Built from calendar
 * fields, so a daylight saving change keeps the hour.
 */
export function reminderTimes(hour: number, now: Date, days: number): Date[] {
  const h = Math.min(23, Math.max(0, Math.floor(hour)));
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, 0, 0, 0);
  const first = today.getTime() > now.getTime() ? 0 : 1;
  const out: Date[] = [];
  for (let i = 0; i < days; i++) {
    out.push(new Date(now.getFullYear(), now.getMonth(), now.getDate() + first + i, h, 0, 0, 0));
  }
  return out;
}

/** A scheduled reminder, as remembered on the device between refreshes. */
export interface PlannedReminder {
  /** ISO time it fires. */
  at: string;
  wordId: number;
}

/**
 * The words recent reminders showed, most recent first, at most `max`. A
 * planned reminder whose time has passed was shown; the rest are about to be
 * replaced, so they do not count.
 */
export function updateHistory(
  history: readonly number[],
  plan: readonly PlannedReminder[],
  now: Date,
  max: number = REMINDER_HISTORY,
): number[] {
  const shown = plan
    .filter((p) => Date.parse(p.at) <= now.getTime())
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .map((p) => p.wordId);
  return [...new Set([...shown, ...history])].slice(0, max);
}

/** The action buttons on a word reminder. */
export const REMINDER_ACTIONS = { save: 'save', hear: 'hear' } as const;

/** Tapping the notification itself (expo-notifications' DEFAULT_ACTION_IDENTIFIER). */
export const DEFAULT_ACTION = 'expo.modules.notifications.actions.DEFAULT';

export type ReminderAction = (typeof REMINDER_ACTIONS)[keyof typeof REMINDER_ACTIONS];

export interface ReminderTarget {
  wordId: number;
  /** The button tapped, or null for a tap on the notification itself. */
  action: ReminderAction | null;
}

/**
 * Where a tap on a reminder goes: the word's page, told to save the word or
 * play it when a button was tapped. Null for a notification that is not a word
 * reminder or an action this app does not know.
 */
export function reminderTarget(actionIdentifier: string, data: unknown): ReminderTarget | null {
  if (typeof data !== 'object' || data === null) return null;
  const wordId = (data as { wordId?: unknown }).wordId;
  if (typeof wordId !== 'number' || !Number.isInteger(wordId)) return null;
  if (actionIdentifier === DEFAULT_ACTION) return { wordId, action: null };
  if (actionIdentifier === REMINDER_ACTIONS.save) return { wordId, action: 'save' };
  if (actionIdentifier === REMINDER_ACTIONS.hear) return { wordId, action: 'hear' };
  return null;
}
