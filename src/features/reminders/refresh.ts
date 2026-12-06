// Gathers what the word reminders need (the collection, the learner's review
// schedule and saved words, and which words recent reminders showed), picks
// and words them (wordReminders.ts) and hands them to src/lib/notifications.
//
// What was scheduled is kept on the device, so the next refresh knows which
// words have already been shown and does not repeat them for a while.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { backend } from '@/lib/backend';
import { loadContent } from '@/lib/content';
import { qk, queryClient } from '@/lib/queryClient';
import { scheduleWordReminders, type WordReminder } from '@/lib/notifications';
import {
  REMINDER_DAYS,
  pickReminderWords,
  reminderContent,
  reminderTimes,
  updateHistory,
  type PlannedReminder,
} from './wordReminders';

const STORAGE_KEY = 'little_lexicon.reminders.v1';
const DAY_MS = 24 * 60 * 60 * 1000;

interface Stored {
  plan: PlannedReminder[];
  history: number[];
}

async function readStored(): Promise<Stored> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return { plan: [], history: [] };
    const parsed = JSON.parse(raw) as Partial<Stored>;
    return {
      plan: Array.isArray(parsed.plan) ? parsed.plan : [],
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch (e) {
    // Losing it only means a recent word may come round again sooner.
    console.warn('reminders: could not read the last plan; starting afresh', e);
    return { plan: [], history: [] };
  }
}

async function run(hour: number, levelEstimate: number | null, now: Date): Promise<boolean> {
  const [content, schedules, saved, stored] = await Promise.all([
    loadContent(),
    queryClient.fetchQuery({
      queryKey: qk.wordSchedules,
      queryFn: () => backend.getWordSchedules(),
    }),
    queryClient.fetchQuery({ queryKey: qk.wordList, queryFn: () => backend.getWordList() }),
    readStored(),
  ]);

  const history = updateHistory(stored.history, stored.plan, now);
  const times = reminderTimes(hour, now, REMINDER_DAYS);
  const first = times[0]!;
  const picks = pickReminderWords({
    catalog: content.words,
    schedules,
    saved: [...saved]
      .sort((a, b) => Date.parse(a.addedAt) - Date.parse(b.addedAt))
      .map((w) => w.content.wordId),
    levelEstimate,
    recent: history,
    days: times.length,
    // The same all day, so reopening the app does not reshuffle new words.
    seed: first.getFullYear() * 10000 + (first.getMonth() + 1) * 100 + first.getDate(),
  });

  const reminders: WordReminder[] = [];
  picks.forEach((pick, i) => {
    const word = content.byId.get(pick.wordId);
    const at = times[i];
    if (!word || !at) return;
    // A day count, so a word that comes round again shows another example.
    const visit = Math.floor(at.getTime() / DAY_MS);
    reminders.push({ at, wordId: word.wordId, content: reminderContent(word, pick.kind, visit) });
  });

  const scheduled = await scheduleWordReminders(reminders);
  if (scheduled) {
    const plan: PlannedReminder[] = reminders.map((r) => ({
      at: r.at.toISOString(),
      wordId: r.wordId,
    }));
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ plan, history } satisfies Stored));
  }
  return scheduled;
}

// One refresh at a time: Settings and the app layout can both ask at once.
let queue: Promise<unknown> = Promise.resolve();

/**
 * Schedule the next REMINDER_DAYS reminders at `hour`, replacing any already
 * scheduled. Returns false, scheduling nothing, when notifications are not
 * allowed. Never asks for permission.
 */
export function refreshWordReminders(
  hour: number,
  levelEstimate: number | null,
  now: Date = new Date(),
): Promise<boolean> {
  const next = queue.then(() => run(hour, levelEstimate, now));
  queue = next.catch(() => {});
  return next;
}
