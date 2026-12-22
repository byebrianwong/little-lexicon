// "Report a problem" with a word: a short form asking what looks wrong, with an
// optional note. It is opened from the "⋯" menu (WordMoreMenu) on the new-word
// card, the answer reveal and an open row in the browse list.
//
// The form opens in place, right under the word's heading, so it appears next
// to the menu that opened it. It is not on its own screen because a session is
// already a full-screen modal.

import { useState } from 'react';
import { View } from 'react-native';
import {
  Button,
  Choice,
  ChoiceGroup,
  Muted,
  Note,
  Row,
  Section,
  TextField,
} from '@/components/ui';
import { MoreMenu } from '@/components/MoreMenu';
import { backend } from '@/lib/backend';
import {
  cleanNote,
  REPORT_NOTE_MAX,
  REPORT_REASONS,
  type ReportReason,
  type ReportScreen,
} from './reasons';

export type ReportStatus = 'closed' | 'open' | 'sending' | 'sent' | 'error';

interface ReportForm {
  headword: string;
  status: ReportStatus;
  reason: ReportReason | null;
  note: string;
  onCancel: () => void;
  onReason: (reason: ReportReason) => void;
  onNote: (note: string) => void;
  onSend: () => void;
}

/** The form. Renders nothing while closed. */
export function ReportProblem({
  headword,
  status,
  reason,
  note,
  onCancel,
  onReason,
  onNote,
  onSend,
  className,
}: ReportForm & { className?: string }) {
  if (status === 'closed') return null;

  if (status === 'sent') {
    return (
      <View className={className}>
        <Note className="py-3">Thanks. We will check this word.</Note>
      </View>
    );
  }

  return (
    <Section label="Report a problem" rule="hairline" className={className}>
      <Muted>{`What looks wrong with ${headword}?`}</Muted>
      <ChoiceGroup className="mt-3">
        {REPORT_REASONS.map((r) => (
          <Choice
            key={r.value}
            label={r.label}
            selected={reason === r.value}
            onPress={() => onReason(r.value)}
          />
        ))}
      </ChoiceGroup>
      <TextField
        variant="box"
        multiline
        value={note}
        onChangeText={onNote}
        maxLength={REPORT_NOTE_MAX}
        placeholder="What should it say? (optional)"
        accessibilityLabel="Details, optional"
        className="mt-4 text-[17px]"
      />
      {status === 'error' ? (
        <Note className="mt-2 text-accent">Could not send the report. Try again.</Note>
      ) : null}
      <Row className="mt-4 gap-3">
        <Button
          title="Send report"
          variant="secondary"
          disabled={reason === null}
          loading={status === 'sending'}
          onPress={onSend}
          className="flex-1"
        />
        <Button title="Cancel" variant="ghost" onPress={onCancel} />
      </Row>
    </Section>
  );
}

/**
 * One word's report: `open` for the menu item and `form` for ReportProblem.
 * The two are apart on screen, so the screen that shows the word holds both.
 */
export function useWordReport({
  wordId,
  headword,
  screen,
}: {
  wordId: number;
  headword: string;
  screen: ReportScreen;
}): { open: () => void; form: ReportForm } {
  const [status, setStatus] = useState<ReportStatus>('closed');
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState('');

  function reset(next: ReportStatus) {
    setStatus(next);
    setReason(null);
    setNote('');
  }

  async function send() {
    if (reason === null || status === 'sending') return;
    setStatus('sending');
    try {
      await backend.reportWord({ wordId, reason, note: cleanNote(note), screen });
      setStatus('sent');
    } catch (err) {
      console.warn(`Report for word ${wordId} failed:`, err);
      setStatus('error');
    }
  }

  return {
    // A form already open keeps what was typed in it.
    open: () => {
      if (status === 'closed' || status === 'sent') reset('open');
    },
    form: {
      headword,
      status,
      reason,
      note,
      onCancel: () => reset('closed'),
      onReason: setReason,
      onNote: setNote,
      onSend: () => void send(),
    },
  };
}

/** The "⋯" button beside a word. */
export function WordMoreMenu({
  headword,
  onReport,
}: {
  headword: string;
  onReport: () => void;
}) {
  return (
    <MoreMenu
      label={`More: ${headword}`}
      items={[
        {
          label: 'Report a problem',
          accessibilityLabel: `Report a problem with ${headword}`,
          icon: 'flag',
          onPress: onReport,
        },
      ]}
    />
  );
}
