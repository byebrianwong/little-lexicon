// Shared reveal shown after every answer: correctness, the correct answer, one
// example, and audio for the word and its definition (Phase 3.1). Modes render
// this in their answered state so audio-on-reveal and the continue affordance
// are consistent everywhere.
//
// It is set like a dictionary entry under an ink rule: the verdict in small
// capitals, the word, its definition, then the example in italic. The
// definition and the example read themselves out when tapped, and icons under
// the word play it, save it and report a problem.
//
// Of the extras (components/WordExtras), only the "Watch out" note is shown,
// under the definition. It names the misreading a wrong answer often comes
// from, and this panel is where that answer gets corrected. The other lines
// are on the new-word card and in All words.

import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import type { ExampleContent, WordContent } from '@/lib/types';
import type { AnswerGrade } from '@/lib/text';
import { speakWord, stopAudio } from '@/lib/audio';
import { Button, Headword, Label, Muted, Note, Row } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { DefinitionLine, ExampleLine } from '@/components/ReadAloud';
import { WatchOut } from '@/components/WordExtras';
import { HearWordButton, WordMeta } from '@/components/WordHeading';
import { watchOutOf } from '@/lib/wordExtras';
import { colors } from '@/theme/colors';
import {
  ReportProblem,
  useWordReport,
  WordMoreMenu,
} from '@/features/report/ReportProblem';
import { SaveWordButton } from '@/features/feed/SaveWordButton';
import { feedbackCorrect, feedbackIncorrect } from './feedback';
import { useScrollToReveal } from './RevealScroll';
import { useGameSavedWords } from './GameContext';

/**
 * What the user typed, for the modes with a text box. The panel uses it to say
 * "close enough" when a typo was accepted, and to show a wrong attempt next to
 * the word that was wanted. Tap-to-choose modes leave it out.
 */
export interface RevealAttempt {
  text: string;
  grade: AnswerGrade;
}

export function Reveal({
  correct,
  content,
  example,
  onContinue,
  nextDueLabel,
  soundEnabled,
  attempt,
}: {
  correct: boolean;
  content: WordContent;
  example?: ExampleContent | null;
  onContinue: () => void;
  nextDueLabel?: string | null;
  soundEnabled: boolean;
  attempt?: RevealAttempt | null;
}) {
  const scrollToReveal = useScrollToReveal();
  const scrolled = useRef(false);
  const saved = useGameSavedWords();
  const report = useWordReport({
    wordId: content.wordId,
    headword: content.headword,
    screen: 'reveal',
  });

  useEffect(() => {
    if (correct) feedbackCorrect(soundEnabled);
    else feedbackIncorrect(soundEnabled);
    speakWord(content);
    // Play once on reveal, and stop on Continue so it cannot play over the
    // next question (which may ask for the same word).
    return stopAudio;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Once the panel has a size, the question area can bring it on screen. Only
  // the first layout counts: the panel is the last thing in the question, and
  // later layouts (a font loading, say) should not re-scroll.
  function onLayout() {
    if (scrolled.current) return;
    scrolled.current = true;
    requestAnimationFrame(scrollToReveal);
  }

  const sense = content.senses[0];

  const nearMiss = correct && attempt?.grade === 'near';
  const title = !correct ? 'Not quite' : nearMiss ? 'Close enough' : 'Correct';
  const typed = attempt && attempt.grade !== 'exact' ? attempt.text.trim() : '';

  return (
    // No entrance animation. The panel used to spring in from 90% scale; on
    // iOS the native-driven spring could stop short of 1 and leave the panel
    // inset from the question above it, and a calm page suits it better.
    <View onLayout={onLayout}>
      <View className="mt-8 border-t border-ink pt-4">
        {/* The tier sits at the end of this line, not after the word, where a
            long word and its part of speech would push it onto a line alone. */}
        <Row className="justify-between gap-2">
          <Row className="gap-2">
            <Icon
              name={correct ? 'check' : 'cross'}
              size={16}
              color={colors.accent}
              strokeWidth={2.25}
            />
            <Label tone="accent">{title}</Label>
          </Row>
          <Label>{`Tier ${content.difficultyTier}`}</Label>
        </Row>
        {typed !== '' ? <Note className="mt-2">{`You typed "${typed}"`}</Note> : null}

        <Headword size="md" className="mt-3">
          {content.headword}
        </Headword>
        <WordMeta
          className="mt-1"
          actions={
            <>
              <HearWordButton word={content} />
              {saved ? (
                <SaveWordButton
                  headword={content.headword}
                  saved={saved.savedIds.has(content.wordId)}
                  onPress={() => saved.toggle(content)}
                />
              ) : null}
              <WordMoreMenu headword={content.headword} onReport={report.open} />
            </>
          }
        >
          {content.ipa ? <Muted>{content.ipa}</Muted> : null}
          {content.partOfSpeech ? <Note>{content.partOfSpeech}</Note> : null}
        </WordMeta>
        <ReportProblem {...report.form} className="mt-4" />
        {sense ? (
          <DefinitionLine
            sense={sense}
            className="mt-3"
            textClassName="text-[19px] leading-[27px]"
          />
        ) : null}
        <WatchOut note={watchOutOf(content)} className="mt-2" />
        {example ? <ExampleLine example={example} className="mt-2" /> : null}
      </View>

      <View className="mt-6 gap-3">
        {nextDueLabel ? (
          <Note className="text-center text-[15px]">{`Next review ${nextDueLabel}`}</Note>
        ) : null}
        <Button title="Continue" onPress={onContinue} />
      </View>
    </View>
  );
}
