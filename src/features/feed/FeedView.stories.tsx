import type { Decorator, Meta, StoryObj } from '@storybook/react-native-web-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { WordsLayout } from '@/features/browse/WordsLayout';
import { phone } from '@/stories/decorators';
import { withoutExtras, word } from '@/stories/fixtures';
import { FeedView } from './FeedView';

const FIRST = word('sycophant');
const WORDS = [FIRST, word('obfuscate'), word('eloquent'), word('quixotic')];

// The feed fills the Words tab under its title and view switch, so the frame
// is part of every snapshot.
const discover: Decorator = (Story, { args }) => (
  <WordsLayout
    view="discover"
    onChangeView={() => {}}
    listCount={(args as { listCount?: number }).listCount}
    onSearch={() => {}}
  >
    <Story />
  </WordsLayout>
);

const meta = {
  title: 'Screens/Words/Discover',
  component: FeedView,
  args: {
    words: WORDS,
    isLoading: false,
    isLoadingMore: false,
    failed: false,
    exhausted: false,
    onLoadMore: fn(),
    statuses: {},
    onLearn: fn(),
    onUnlearn: fn(),
    onKnow: fn(),
    onUnknow: fn(),
    onVisibleWord: fn(),
    notice: null,
    listCount: 0,
    onOpenList: fn(),
    onStartSession: fn(),
    soundEnabled: true,
  },
  decorators: [discover, phone],
} satisfies Meta<typeof FeedView>;

export default meta;
type Story = StoryObj<typeof meta>;

// The pages size themselves from a measurement, so each story waits for the
// word before the snapshot is taken.
async function showsFirstWord(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  await expect(await canvas.findByText(FIRST.headword)).toBeInTheDocument();
  return canvas;
}

/** The first word, untouched, with the hint about tapping a line and scrolling. */
export const FirstWord: Story = {
  play: async ({ canvasElement }) => {
    const canvas = await showsFirstWord(canvasElement);
    await expect(canvas.getByText('Tap a line to hear it. Scroll for the next word.')).toBeInTheDocument();
  },
};

/** With sound off the lines are plain text, so the hint is only about scrolling. */
export const SoundOff: Story = {
  args: { soundEnabled: false },
  play: async ({ canvasElement }) => {
    const canvas = await showsFirstWord(canvasElement);
    await expect(canvas.getByText('Scroll for the next word')).toBeInTheDocument();
    await expect(
      canvas.queryByRole('button', { name: /^Hear the definition/ }),
    ).not.toBeInTheDocument();
  },
};

/**
 * A word with every extra. The feed shows only the tone label, beside the part
 * of speech, and the Watch out note, under the definition.
 */
export const WordWithEveryExtra: Story = {
  args: { words: [word('loquacious'), ...WORDS] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText('loquacious')).toBeInTheDocument();
    await expect(canvas.getByText('formal')).toBeInTheDocument();
    await expect(canvas.getByText('Watch out')).toBeInTheDocument();
    await expect(canvas.queryByText('Similar')).not.toBeInTheDocument();
  },
};

/** A word with none of the extras looks as it did before them. */
export const WordWithNoExtras: Story = {
  args: { words: [withoutExtras(word('quixotic')), ...WORDS] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText('quixotic')).toBeInTheDocument();
    await expect(canvas.queryByText('Watch out')).not.toBeInTheDocument();
  },
};

/** Tapping the bookmark passes the word up; the screen does the writing. */
export const TapSaveForLater: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = await showsFirstWord(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: `Save for later: ${FIRST.headword}` }));
    await expect(args.onLearn).toHaveBeenCalledWith(FIRST);
  },
};

/** Saved: the buttons give way to a line and an undo icon. */
export const SavedForLater: Story = {
  args: { statuses: { [FIRST.wordId]: 'listed' }, listCount: 1 },
  play: async ({ canvasElement, args }) => {
    const canvas = await showsFirstWord(canvasElement);
    // The Words tab above has a "Saved" too; the message is announced.
    await expect(canvas.getByText('Saved', { selector: '[aria-live]' })).toBeInTheDocument();
    await userEvent.click(
      canvas.getByRole('button', { name: `Undo: take ${FIRST.headword} off saved words` }),
    );
    await expect(args.onUnlearn).toHaveBeenCalledWith(FIRST);
  },
};

/** "I know it" while the word is still on screen: nothing is stored yet, so undo is offered. */
export const KnownNotYetSaved: Story = {
  args: { statuses: { [FIRST.wordId]: 'pendingKnown' } },
  play: async ({ canvasElement }) => {
    const canvas = await showsFirstWord(canvasElement);
    await expect(
      canvas.getByRole('button', { name: `Undo: ${FIRST.headword} is not known` }),
    ).toBeInTheDocument();
  },
};

/** Stored as known after scrolling away and back. There is no undo at this point. */
export const KnownSaved: Story = {
  args: { statuses: { [FIRST.wordId]: 'known' } },
  play: async ({ canvasElement }) => {
    const canvas = await showsFirstWord(canvasElement);
    await expect(canvas.getByText('Marked as known')).toBeInTheDocument();
    await expect(canvas.queryByRole('button', { name: /^Undo/ })).not.toBeInTheDocument();
  },
};

/** A write failed. The message sits over the top of the page. */
export const SaveFailed: Story = {
  args: { notice: `Could not save “${FIRST.headword}”. Try again.` },
  play: async ({ canvasElement }) => {
    const canvas = await showsFirstWord(canvasElement);
    await expect(canvas.getByText(/Could not save/)).toBeInTheDocument();
  },
};

export const Loading: Story = {
  args: { words: [], isLoading: true },
};

/** The first page did not load. */
export const LoadFailed: Story = {
  args: { words: [], failed: true },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole('button', { name: 'Try again' }));
    await expect(args.onLoadMore).toHaveBeenCalled();
  },
};

/** Every unseen word has been shown, and some are waiting on the list. */
export const EndWithList: Story = {
  args: { words: [], exhausted: true, listCount: 3 },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText('That is every new word.')).toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: 'Start a session' }));
    await expect(args.onStartSession).toHaveBeenCalled();
  },
};

/** The end, with nothing on the list: no buttons. */
export const EndWithEmptyList: Story = {
  args: { words: [], exhausted: true, listCount: 0 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText('That is every new word.')).toBeInTheDocument();
    await expect(canvas.queryByRole('button', { name: 'Start a session' })).not.toBeInTheDocument();
  },
};
