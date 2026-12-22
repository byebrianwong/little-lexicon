// Lines of a word's entry that read themselves out when tapped: the
// definition, an example sentence and the memory hook. There is no speaker
// button beside them. The line turns red while it is being read, and a second
// tap stops it.
//
// With sound turned off in Settings a line is plain text, so there is never a
// control that does nothing.

import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Body, cx, Note } from '@/components/ui';
import { speakDefinition, speakHook, speakSentence, stopAudio } from '@/lib/audio';
import { pickExample } from '@/lib/examples';
import {
  definitionClip,
  hookClip,
  sentenceClip,
  useIsReading,
  type ClipKey,
} from '@/lib/nowReading';
import type { ExampleContent, SenseContent, WordContent } from '@/lib/types';

interface LineProps {
  /** False when sound is off in Settings: the line is then plain text. */
  soundEnabled?: boolean;
  /** Spacing around the line. */
  className?: string;
  /** Size and line height of the text. */
  textClassName?: string;
}

function ReadAloudLine({
  clip,
  label,
  onHear,
  soundEnabled = true,
  live = false,
  className,
  children,
}: {
  clip: ClipKey;
  /** What a tap reads, then the text itself, because the label replaces it. */
  label: string;
  onHear: () => void;
  soundEnabled?: boolean;
  /** Announce the text when it changes. */
  live?: boolean;
  className?: string;
  children: (tone: string | false) => React.ReactNode;
}) {
  const reading = useIsReading(clip);
  const liveRegion = live ? 'polite' : undefined;
  if (!soundEnabled) {
    return (
      <View accessibilityLiveRegion={liveRegion} className={className}>
        {children(false)}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityLiveRegion={liveRegion}
      onPress={() => (reading ? stopAudio() : onHear())}
      // One line of text is shorter than a finger needs.
      hitSlop={6}
      // No fade under the pointer while it is read, so the red stays full.
      className={cx('active:opacity-60', !reading && 'web:hover:opacity-70', className)}
    >
      {children(reading && 'text-accent')}
    </Pressable>
  );
}

/** The definition the app shows: the plain one when the sense has it. */
export function DefinitionLine({
  sense,
  soundEnabled,
  className,
  textClassName,
}: LineProps & { sense: SenseContent }) {
  const text = sense.plainLanguageDefinition ?? sense.definition;
  return (
    <ReadAloudLine
      clip={definitionClip(sense.senseId)}
      label={`Hear the definition: ${text}`}
      onHear={() => void speakDefinition(sense)}
      soundEnabled={soundEnabled}
      className={className}
    >
      {(tone) => <Body className={cx(textClassName, tone)}>{text}</Body>}
    </ReadAloudLine>
  );
}

export function ExampleLine({
  example,
  live,
  soundEnabled,
  className,
  textClassName = 'text-[17px] leading-[25px]',
}: LineProps & {
  example: ExampleContent;
  /** Announce the sentence when it changes. */
  live?: boolean;
}) {
  return (
    <ReadAloudLine
      clip={sentenceClip(example.exampleId)}
      label={`Hear the sentence: ${example.text}`}
      onHear={() => void speakSentence(example)}
      soundEnabled={soundEnabled}
      live={live}
      className={className}
    >
      {(tone) => <Note className={cx(textClassName, tone)}>{`“${example.text}”`}</Note>}
    </ReadAloudLine>
  );
}

/** The memory hook. Renders nothing for a word without one. */
export function HookLine({
  word,
  soundEnabled,
  className,
  textClassName,
}: LineProps & { word: WordContent }) {
  const hook = word.mnemonics[0];
  if (!hook) return null;
  return (
    <ReadAloudLine
      clip={hookClip(word.wordId)}
      label={`Hear the memory hook: ${hook}`}
      onHear={() => void speakHook(word)}
      soundEnabled={soundEnabled}
      className={className}
    >
      {(tone) => <Body className={cx(textClassName, tone)}>{hook}</Body>}
    </ReadAloudLine>
  );
}

/**
 * One example at a time, with a dot for each under it. The dots are one
 * button that steps to the next example and goes back to the first after the
 * last. A word with one example has no dots.
 */
export function ExampleStepper({
  examples,
  soundEnabled,
  className,
}: {
  examples: readonly ExampleContent[];
  soundEnabled?: boolean;
  className?: string;
}) {
  const [step, setStep] = useState(0);
  const example = pickExample(examples, step);
  const reading = useIsReading(example ? sentenceClip(example.exampleId) : null);
  if (!example) return null;
  const next = (step + 1) % examples.length;

  return (
    <View className={className}>
      <ExampleLine example={example} live soundEnabled={soundEnabled} />
      {examples.length > 1 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Next example, ${next + 1} of ${examples.length}`}
          onPress={() => {
            // Do not go on reading a sentence that is no longer shown.
            if (reading) stopAudio();
            setStep(next);
          }}
          className="h-[44px] flex-row items-center gap-2 self-start pr-8 active:opacity-60 web:hover:opacity-70"
        >
          {examples.map((e, i) => (
            <View
              key={e.exampleId}
              className={cx(
                'h-[7px] w-[7px] rounded-full border border-ink',
                i === step && 'bg-ink',
              )}
            />
          ))}
        </Pressable>
      ) : null}
    </View>
  );
}
