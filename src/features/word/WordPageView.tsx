// One word on its own page. A word reminder opens it (app/word/[id].tsx), so
// it shows the whole entry the notification only had room to start: the
// word, pronunciation, part of speech, definition, the examples, the extra
// lines and the memory hook, with icons to hear the word and save it. The
// definition, example and hook read themselves out when tapped.
//
// The screen owns the data and the writes; this lays them out.

import { useMemo } from 'react';
import { View } from 'react-native';
import {
  Body,
  Button,
  Headword,
  Muted,
  Note,
  RunnerHeader,
  Screen,
  Section,
  Spinner,
} from '@/components/ui';
import { DefinitionLine, ExampleStepper, HookLine } from '@/components/ReadAloud';
import { ExtraLines, ToneLabel, WatchOut } from '@/components/WordExtras';
import { HearWordButton, WordMeta } from '@/components/WordHeading';
import { SaveWordButton } from '@/features/feed/SaveWordButton';
import type { WordContent } from '@/lib/types';
import { EXTRA_LINES, wordExtras } from '@/lib/wordExtras';

export type WordPageState =
  | { kind: 'loading' }
  | { kind: 'missing' }
  | { kind: 'failed' }
  | { kind: 'word'; word: WordContent; collection: readonly WordContent[] };

export interface WordPageViewProps {
  state: WordPageState;
  saved: boolean;
  onToggleSave: () => void;
  /** A line under the header: what a notification button did, or why it could not. */
  notice: string | null;
  soundEnabled: boolean;
  onClose: () => void;
  onRetry: () => void;
}

export function WordPageView(props: WordPageViewProps) {
  const { state, onClose } = props;
  return (
    <Screen scroll insets="window" className="px-0 pt-0">
      <RunnerHeader closeLabel="Close" onClose={onClose} />
      <View className="px-6 pt-4">
        {state.kind === 'loading' ? (
          <View className="items-center pt-16">
            <Spinner size="large" />
          </View>
        ) : state.kind === 'missing' ? (
          <View className="pt-8">
            <Body>This word is no longer in Little Lexicon.</Body>
            <View className="mt-6">
              <Button title="Close" variant="secondary" onPress={onClose} />
            </View>
          </View>
        ) : state.kind === 'failed' ? (
          <View className="pt-8">
            <Body>Could not load this word.</Body>
            <View className="mt-6">
              <Button title="Try again" variant="secondary" onPress={props.onRetry} />
            </View>
          </View>
        ) : (
          <Entry {...props} word={state.word} collection={state.collection} />
        )}
      </View>
    </Screen>
  );
}

function Entry({
  word,
  collection,
  saved,
  onToggleSave,
  notice,
  soundEnabled,
}: WordPageViewProps & { word: WordContent; collection: readonly WordContent[] }) {
  const sense = word.senses[0];
  const extras = useMemo(() => wordExtras(word, collection), [word, collection]);

  return (
    <View>
      {notice ? (
        <Note accessibilityLiveRegion="polite" className="mb-4 text-accent">
          {notice}
        </Note>
      ) : null}

      <Headword>{word.headword}</Headword>
      <WordMeta
        className="mt-1"
        actions={
          <>
            <HearWordButton word={word} soundEnabled={soundEnabled} />
            <SaveWordButton headword={word.headword} saved={saved} onPress={onToggleSave} />
          </>
        }
      >
        {word.ipa ? <Muted>{word.ipa}</Muted> : null}
        {word.partOfSpeech ? <Note className="text-[17px]">{word.partOfSpeech}</Note> : null}
        <ToneLabel tone={extras.tone} />
      </WordMeta>

      <View className="mt-6 gap-3 border-t border-ink pt-4">
        {sense ? (
          <DefinitionLine
            sense={sense}
            soundEnabled={soundEnabled}
            textClassName="text-[20px] leading-[29px]"
          />
        ) : null}
        <WatchOut note={extras.watchOut} />
        {sense ? (
          <ExampleStepper examples={sense.examples} soundEnabled={soundEnabled} />
        ) : null}

        <ExtraLines extras={extras} lines={EXTRA_LINES} />

        {word.mnemonics[0] ? (
          <Section label="Memory hook" rule="hairline" className="mt-1">
            <HookLine
              word={word}
              soundEnabled={soundEnabled}
              textClassName="text-[17px] leading-[25px]"
            />
          </Section>
        ) : null}
      </View>
    </View>
  );
}
