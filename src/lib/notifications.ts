// Opt-in daily reminders (Phase 6.3). Local notifications only; no push server.
// Each reminder shows a word (features/reminders/wordReminders.ts decides
// which and what it says), with Save and Hear buttons. This module only talks
// to expo-notifications. Every call is a no-op on web, and nothing here asks
// for permission except requestPermission, which Settings calls when the
// learner turns reminders on.

import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { REMINDER_ACTIONS, type ReminderContent } from '@/features/reminders/wordReminders';

/** The single repeating reminder earlier versions scheduled. Cancelled on sight. */
const LEGACY_REMINDER_ID = 'little-lexicon-daily-reminder';
/** Prefix of every word reminder's identifier; the rest is its day. */
const WORD_REMINDER_PREFIX = 'little-lexicon-word-';
/** iOS category that carries the Save and Hear buttons. */
const WORD_CATEGORY = 'little-lexicon-word';
/** Android channel, shown as "Daily word" in the system's notification settings. */
const WORD_CHANNEL = 'daily-word';

export async function hasPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  return (await Notifications.getPermissionsAsync()).granted;
}

export async function requestPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  if (await hasPermission()) return true;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

let setUp: Promise<void> | null = null;

/**
 * Register the Android channel and the action buttons. Both must exist before
 * a reminder is shown, and registering again is harmless, so this runs once
 * per app launch before the first schedule.
 */
function ensureSetUp(): Promise<void> {
  setUp ??= (async () => {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(WORD_CHANNEL, {
        name: 'Daily word',
        description: 'One word a day, at the time you choose in Settings.',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    // Both buttons open the app: saving needs the signed-in backend, and
    // expo-notifications cannot play audio without the app in front.
    await Notifications.setNotificationCategoryAsync(WORD_CATEGORY, [
      {
        identifier: REMINDER_ACTIONS.save,
        buttonTitle: 'Save',
        options: { opensAppToForeground: true },
      },
      {
        identifier: REMINDER_ACTIONS.hear,
        buttonTitle: 'Hear',
        options: { opensAppToForeground: true },
      },
    ]);
  })().catch((e: unknown) => {
    setUp = null;
    throw e;
  });
  return setUp;
}

export interface WordReminder {
  at: Date;
  wordId: number;
  content: ReminderContent;
}

function dayKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/**
 * Replace every scheduled reminder with these. Returns false, scheduling
 * nothing, when notifications are not allowed. Does not ask for permission.
 */
export async function scheduleWordReminders(reminders: readonly WordReminder[]): Promise<boolean> {
  if (!(await hasPermission())) return false;
  await ensureSetUp();
  await cancelWordReminders();
  for (const r of reminders) {
    await Notifications.scheduleNotificationAsync({
      identifier: `${WORD_REMINDER_PREFIX}${dayKey(r.at)}`,
      content: {
        title: r.content.title,
        subtitle: r.content.subtitle,
        body: r.content.body,
        data: { wordId: r.wordId },
        categoryIdentifier: WORD_CATEGORY,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: r.at,
        channelId: WORD_CHANNEL,
      },
    });
  }
  return true;
}

/** Cancel every reminder this app scheduled, including the old repeating one. */
export async function cancelWordReminders(): Promise<void> {
  if (Platform.OS === 'web') return;
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const ours = scheduled
    .map((n) => n.identifier)
    .filter((id) => id === LEGACY_REMINDER_ID || id.startsWith(WORD_REMINDER_PREFIX));
  await Promise.all(ours.map((id) => Notifications.cancelScheduledNotificationAsync(id)));
}

export interface ReminderTap {
  /** Identifies this one tap, so it is handled once. */
  key: string;
  actionIdentifier: string;
  data: unknown;
  /** Removes the notification from the tray. Android leaves it after a button tap. */
  dismiss: () => void;
}

function toTap(response: Notifications.NotificationResponse): ReminderTap {
  const request = response.notification.request;
  return {
    key: `${request.identifier}:${response.actionIdentifier}:${response.notification.date}`,
    actionIdentifier: response.actionIdentifier,
    data: request.content.data,
    dismiss: () => {
      Notifications.dismissNotificationAsync(request.identifier).catch((e: unknown) => {
        console.warn('notifications: could not dismiss a reminder after a tap', e);
      });
    },
  };
}

/**
 * Call `onTap` for the tap that launched the app, if any, and for each tap
 * after. Returns an unsubscribe function.
 */
export function onReminderTap(onTap: (tap: ReminderTap) => void): () => void {
  if (Platform.OS === 'web') return () => {};
  const launch = Notifications.getLastNotificationResponse();
  if (launch) {
    onTap(toTap(launch));
    // Otherwise the same tap is reported again the next time this mounts.
    Notifications.clearLastNotificationResponse();
  }
  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    onTap(toTap(response));
    Notifications.clearLastNotificationResponse();
  });
  return () => sub.remove();
}
