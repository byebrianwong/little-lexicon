import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import { fn } from 'storybook/test';
import { phone } from '@/stories/decorators';
import { WORDS, word } from '@/stories/fixtures';
import { WordPageView } from './WordPageView';

const meta = {
  title: 'Screens/Word page',
  component: WordPageView,
  args: {
    state: { kind: 'word', word: word('sycophant'), collection: WORDS },
    saved: false,
    onToggleSave: fn(),
    notice: null,
    soundEnabled: true,
    onClose: fn(),
    onRetry: fn(),
  },
  decorators: [phone],
} satisfies Meta<typeof WordPageView>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Opened by tapping a word reminder. */
export const Word: Story = {};

/** Opened by the reminder's Save button: the word is saved and the page says so. */
export const SavedFromReminder: Story = {
  args: { saved: true, notice: 'Saved for later.' },
};

/** The Hear button with sound turned off in Settings. */
export const SoundOff: Story = {
  args: { soundEnabled: false, notice: 'Sound is off. Turn it on in Settings to hear words.' },
};

export const Loading: Story = { args: { state: { kind: 'loading' } } };

/** A reminder for a word that a later update removed. */
export const Missing: Story = { args: { state: { kind: 'missing' } } };

export const Failed: Story = { args: { state: { kind: 'failed' } } };
