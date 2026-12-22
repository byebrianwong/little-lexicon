// The parts at the top of a word's entry that several screens share: the line
// under the headword with the word's icons at its right, and the row in a word
// list that opens and closes an entry.

import { Pressable, View } from 'react-native';
import { Body, IconButton, Label, Row } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { colors } from '@/theme/colors';
import { speakWord, type SpeakableWord } from '@/lib/audio';
import { useIsReading, wordClip } from '@/lib/nowReading';

/**
 * The line under a headword: pronunciation, part of speech and labels at the
 * left, and the word's icons at the right.
 *
 * The icons sit here and not beside the headword because a long headword and
 * three icons do not fit one line on a phone, and a single word cannot wrap
 * without being split. This text can.
 */
export function WordMeta({
  children,
  actions,
  className,
}: {
  children: React.ReactNode;
  /** 44 px icon buttons: hear, save, more. */
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <Row className={`items-start justify-between gap-2 ${className ?? ''}`}>
      <View className="flex-1 flex-row flex-wrap items-baseline gap-x-3">{children}</View>
      {/* The buttons are taller than the text. The negative margins let them
          overlap the space around the line instead of making it taller, and
          put the last icon at the edge of the column. */}
      {actions ? <Row className="-my-[11px] -mr-[12px]">{actions}</Row> : null}
    </Row>
  );
}

/** Plays the headword. The speaker is red while it plays. */
export function HearWordButton({
  word,
  soundEnabled = true,
}: {
  word: SpeakableWord;
  soundEnabled?: boolean;
}) {
  const reading = useIsReading(wordClip(word.wordId));
  return (
    <IconButton
      icon="speaker"
      label={`Hear ${word.headword}`}
      tone={reading ? 'accent' : 'ink'}
      onPress={() => {
        if (soundEnabled) void speakWord(word);
      }}
    />
  );
}

/**
 * The row in a word list that opens and closes an entry. Closed, the whole
 * row is one button and holds the definition. Open, only the headword line is,
 * so the lines under it can have controls of their own: React Native Web
 * renders every Pressable as a <button>, and a button inside a button is
 * invalid HTML.
 */
export function WordRowToggle({
  headword,
  tier,
  details,
  accessibilityLabel,
  expanded,
  onToggle,
  children,
}: {
  headword: string;
  tier: number;
  /** Beside the headword while closed: pronunciation, part of speech. */
  details: React.ReactNode;
  /** Without the "Expand" or "Collapse" that this adds. */
  accessibilityLabel: string;
  expanded: boolean;
  onToggle: () => void;
  /** Under the headword while closed. */
  children: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityLabel={`${accessibilityLabel}. ${expanded ? 'Collapse' : 'Expand'}`}
      accessibilityState={{ expanded }}
      className={`pt-4 active:bg-paper-deep web:hover:bg-paper-deep ${expanded ? 'pb-1' : 'pb-4'}`}
    >
      <Row className="items-start justify-between gap-3">
        <View className="flex-1 flex-row flex-wrap items-baseline gap-x-2">
          <Body className="font-serif-medium text-[24px] leading-[30px]">{headword}</Body>
          {expanded ? null : details}
        </View>
        <Row className="gap-2 pt-[6px]">
          <Label>{`Tier ${tier}`}</Label>
          <Icon
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={16}
            color={colors.graphite}
          />
        </Row>
      </Row>
      {expanded ? null : children}
    </Pressable>
  );
}
