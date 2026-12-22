// Which text is being read aloud right now, so the screen can colour that line
// while it plays. lib/audio sets it when a clip starts and clears it when the
// clip ends or is stopped; components read it with useIsReading.
//
// It is separate from lib/audio because Storybook replaces that module with a
// silent one, and a story still has to be able to show a line being read.

import { create } from 'zustand';

/** Names one piece of text that can be read out. */
export type ClipKey = `${'word' | 'definition' | 'sentence' | 'hook'}:${number}`;

export const wordClip = (wordId: number): ClipKey => `word:${wordId}`;
export const definitionClip = (senseId: number): ClipKey => `definition:${senseId}`;
export const sentenceClip = (exampleId: number): ClipKey => `sentence:${exampleId}`;
export const hookClip = (wordId: number): ClipKey => `hook:${wordId}`;

const useNowReading = create<{ clip: ClipKey | null }>(() => ({ clip: null }));

/** Only one clip plays at a time, so this replaces whatever was being read. */
export function setNowReading(clip: ClipKey | null): void {
  useNowReading.setState({ clip });
}

export function nowReading(): ClipKey | null {
  return useNowReading.getState().clip;
}

/** Whether this text is being read out. Pass null for text with no audio. */
export function useIsReading(clip: ClipKey | null): boolean {
  return useNowReading((s) => clip !== null && s.clip === clip);
}
