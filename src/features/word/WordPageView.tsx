// One word on its own page. A word reminder opens it (app/word/[id].tsx), so
// it shows the whole entry the notification only had room to start: the
// word, pronunciation, part of speech, definition, an example, audio, the
// memory hook, the extra lines and the Save control.
//
// The screen owns the data and the writes; this lays them out.

import { useMemo, useState } from 'react';
import { View } from 'react-native';
import {
  Body,
  Button,
  Headword,
  Note,
  Pronunciation,
  Row,
  RunnerHeader,
  Screen,
  Section,
  Spinner,
  TextButton,
} from '@/components/ui';
import { ExtraLines, ToneLabel, WatchOut } from '@/components/WordExtras';
import { SaveWordButton } from '@/features/feed/SaveWordButton';
import { speakDefinition, speakHook, speakSentence, speakWord } from '@/lib/audio';
import { pickExample } from '@/lib/examples';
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
  const examples = sense?.examples ?? [];
  const [exampleStep, setExampleStep] = useState(0);
  const example = pickExample(examples, exampleStep);
  const nextStep = examples.length > 0 ? (exampleStep + 1) % examples.length : 0;
  const definition = sense?.plainLanguageDefinition ?? sense?.definition ?? '';
  const extras = useMemo(() => wordExtras(word, collection), [word, collection]);

  return (
    <View>
      {notice ? (
        <Note accessibilityLiveRegion="polite" className="mb-4 text-accent">
          {notice}
        </Note>
      ) : null}

      <View className="flex-row flex-wrap items-baseline gap-x-3">
        <Headword>{word.headword}</Headword>
        <Pronunciation
          ipa={word.ipa}
          headword={word.headword}
          onPress={() => {
            if (soundEnabled) void speakWord(word);
          }}
        />
      </View>
      <View className="mt-1 flex-row flex-wrap items-baseline gap-x-3">
        {word.partOfSpeech ? <Note className="text-[17px]">{word.partOfSpeech}</Note> : null}
        <ToneLabel tone={extras.tone} />
      </View>

      <View className="mt-6 gap-3 border-t border-ink pt-4">
        <Body className="text-[20px] leading-[29px]">{definition}</Body>
        <WatchOut note={extras.watchOut} />
        {example ? (
          <View>
            <Note
              accessibilityLiveRegion="polite"
              className="text-[17px] leading-[25px]"
            >{`“${example.text}”`}</Note>
            {examples.length > 1 ? (
              <TextButton
                icon="arrow-right"
                label="Next example"
                accessibilityLabel={`Next example, ${nextStep + 1} of ${examples.length}`}
                onPress={() => setExampleStep(nextStep)}
              />
            ) : null}
          </View>
        ) : null}

        <Row className="flex-wrap gap-x-6">
          <TextButton
            icon="speaker"
            label="Word"
            accessibilityLabel={`Hear ${word.headword}`}
            onPress={() => {
              if (soundEnabled) void speakWord(word);
            }}
          />
          {sense ? (
            <TextButton
              icon="speaker"
              label="Definition"
              accessibilityLabel="Definition: hear it read out"
              onPress={() => {
                if (soundEnabled) void speakDefinition(sense);
              }}
            />
          ) : null}
          {example ? (
            <TextButton
              icon="speaker"
              label="Sentence"
              accessibilityLabel="Hear the example sentence"
              onPress={() => {
                if (soundEnabled) void speakSentence(example);
              }}
            />
          ) : null}
        </Row>

        <SaveWordButton headword={word.headword} saved={saved} onPress={onToggleSave} />

        <ExtraLines extras={extras} lines={EXTRA_LINES} className="mt-2" />

        {word.mnemonics[0] ? (
          <Section label="Memory hook" rule="hairline" className="mt-1">
            <Body className="text-[17px] leading-[25px]">{word.mnemonics[0]}</Body>
            <TextButton
              icon="speaker"
              label="Hook"
              accessibilityLabel="Memory hook: hear it read out"
              onPress={() => {
                if (soundEnabled) void speakHook(word);
              }}
            />
          </Section>
        ) : null}
      </View>
    </View>
  );
}
