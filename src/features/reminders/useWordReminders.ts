// Keeps the word reminders current, and opens a word when one is tapped.
// Mounted once, in the signed-in tab layout.

import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { router } from 'expo-router';
import { useProfile } from '@/features/review/queries';
import { cancelWordReminders, onReminderTap } from '@/lib/notifications';
import { refreshWordReminders } from './refresh';
import { reminderTarget } from './wordReminders';

/**
 * How long after a refresh coming back to the app refreshes again. Words
 * started or reviewed since then change which words the reminders show.
 */
const REFRESH_AFTER_MS = 60 * 60 * 1000;

/**
 * Reschedule the reminders when the app opens, when it comes back after a
 * while, and when the reminder time or level changes. With reminders off,
 * cancel any left on the device.
 */
export function useWordReminders(): void {
  const profile = useProfile();
  const hour = profile.data?.reminderHour;
  const level = profile.data?.levelEstimate ?? null;

  useEffect(() => {
    if (Platform.OS === 'web' || hour === undefined) return;
    let lastRun = 0;
    const refresh = () => {
      lastRun = Date.now();
      const work = hour === null ? cancelWordReminders() : refreshWordReminders(hour, level);
      work.catch((e: unknown) => {
        console.warn('reminders: could not update the scheduled word reminders', e);
      });
    };
    refresh();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && Date.now() - lastRun > REFRESH_AFTER_MS) refresh();
    });
    return () => sub.remove();
  }, [hour, level]);
}

/** Taps already handled, so a launch tap reported twice opens one page. */
const handled = new Set<string>();

/** Open the word a reminder shows, saving or playing it if a button was tapped. */
export function useReminderTaps(): void {
  useEffect(
    () =>
      onReminderTap((tap) => {
        if (handled.has(tap.key)) return;
        handled.add(tap.key);
        const target = reminderTarget(tap.actionIdentifier, tap.data);
        if (!target) return;
        if (target.action) tap.dismiss();
        router.push({
          pathname: '/word/[id]',
          params: target.action
            ? { id: String(target.wordId), action: target.action }
            : { id: String(target.wordId) },
        });
      }),
    [],
  );
}
