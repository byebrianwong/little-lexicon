// Auth session state (Zustand). Subscribes to the backend's auth changes once
// and exposes a simple status for the route guard.

import { create } from 'zustand';
import { backend, type AuthSession } from '@/lib/backend';
import { cancelWordReminders } from '@/lib/notifications';

type AuthStatus = 'loading' | 'signedIn' | 'signedOut';

interface AuthState {
  status: AuthStatus;
  session: AuthSession | null;
  initialized: boolean;
  init: () => Promise<void>;
  signOut: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  status: 'loading',
  session: null,
  initialized: false,

  init: async () => {
    if (get().initialized) return;
    set({ initialized: true });
    backend.onAuthStateChange((session) => {
      set({ session, status: session ? 'signedIn' : 'signedOut' });
    });
    const session = await backend.getSession();
    set({ session, status: session ? 'signedIn' : 'signedOut' });
  },

  signOut: async () => {
    // The reminders show this account's words and open its saved list.
    await cancelWordReminders().catch((e: unknown) => {
      console.warn('auth: could not cancel the word reminders at sign-out', e);
    });
    await backend.signOut();
    set({ session: null, status: 'signedOut' });
  },
}));
