// A word's own page, opened from a word reminder (features/reminders). The
// reminder's Save and Hear buttons arrive here as `action`, which is carried
// out once, when the word (and for Save, the saved list) has loaded.

import { useEffect, useMemo, useRef, useState } from 'react';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useAuthStore } from '@/features/auth/authStore';
import { useAddToList, useSavedWords, useWordList } from '@/features/feed/queries';
import { useAllWords } from '@/features/learning/queries';
import { useSettingsStore } from '@/features/settings/settingsStore';
import { WordPageView, type WordPageState } from '@/features/word/WordPageView';
import { speakWord } from '@/lib/audio';

export default function WordPage() {
  const { id, action } = useLocalSearchParams<{ id: string; action?: string }>();
  const wordId = Number(id);
  const status = useAuthStore((s) => s.status);
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);
  const settingsHydrated = useSettingsStore((s) => s.hydrated);
  const allWords = useAllWords(status === 'signedIn');
  const list = useWordList();
  const saved = useSavedWords();
  const { mutate: addWord } = useAddToList();
  const [notice, setNotice] = useState<string | null>(null);

  const word = useMemo(
    () => allWords.data?.find((w) => w.wordId === wordId),
    [allWords.data, wordId],
  );

  const state: WordPageState = word
    ? { kind: 'word', word, collection: allWords.data ?? [] }
    : allWords.isError
      ? { kind: 'failed' }
      : allWords.data
        ? { kind: 'missing' }
        : { kind: 'loading' };

  // The button's action runs once per visit, not again on a re-render.
  const acted = useRef(false);
  const listLoaded = list.data !== undefined;
  const isSaved = word ? saved.savedIds.has(word.wordId) : false;
  useEffect(() => {
    if (acted.current || !word) return;
    if (action === 'save') {
      if (!listLoaded) return;
      acted.current = true;
      if (isSaved) {
        setNotice('Already in your saved words.');
        return;
      }
      setNotice('Saved for later.');
      addWord(word, {
        onError: () => setNotice(`Could not save “${word.headword}”. Try again.`),
      });
    } else if (action === 'hear') {
      if (!settingsHydrated) return;
      acted.current = true;
      if (soundEnabled) void speakWord(word);
      else setNotice('Sound is off. Turn it on in Settings to hear words.');
    } else {
      acted.current = true;
    }
  }, [action, word, listLoaded, isSaved, addWord, settingsHydrated, soundEnabled]);

  if (status === 'signedOut') return <Redirect href="/(auth)/sign-in" />;

  return (
    <WordPageView
      state={state}
      saved={isSaved}
      onToggleSave={() => {
        setNotice(null);
        if (word) saved.toggle(word);
      }}
      notice={notice}
      soundEnabled={soundEnabled}
      onClose={() => {
        if (router.canGoBack()) router.back();
        else router.replace('/(app)');
      }}
      onRetry={() => void allWords.refetch()}
    />
  );
}
