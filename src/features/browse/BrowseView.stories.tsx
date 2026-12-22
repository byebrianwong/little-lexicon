import type { Decorator, Meta, StoryObj } from '@storybook/react-native-web-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { phone } from '@/stories/decorators';
import { WORDS, withoutExtras, word } from '@/stories/fixtures';
import type { WordTracker } from '@/features/tracker/tracker';
import { BrowseView } from './BrowseView';
import { WordsLayout } from './WordsLayout';

const allWords: Decorator = (Story) => (
  <WordsLayout view="all" onChangeView={() => {}} listCount={2} onSearch={() => {}}>
    <Story />
  </WordsLayout>
);

const meta = {
  title: 'Screens/Words/All words',
  component: BrowseView,
  args: {
    words: WORDS,
    isLoading: false,
    soundEnabled: true,
    savedIds: new Set<number>(),
    trackers: new Map(),
    onToggleSave: fn(),
  },
  decorators: [allWords, phone],
} satisfies Meta<typeof BrowseView>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The collection, collapsed. Each row shows the word, tier and meaning. */
export const List: Story = {};

/** An open row adds the example, the memory hook and the word's icons. */
export const RowExpanded: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText('ephemeral'));
    await expect(await canvas.findByText('Memory hook')).toBeInTheDocument();
  },
};

/**
 * An open row shows every extra: Watch out under the definition, then Also
 * means, Similar, Opposite, Often used, Origin and Same root. The tone label
 * sits beside the part of speech, open or closed.
 */
export const RowWithEveryExtra: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByPlaceholderText('Search words and meanings'), 'loquacious');
    await userEvent.click(await canvas.findByRole('button', { name: 'loquacious. Expand' }));
    await expect(await canvas.findByText('Watch out')).toBeInTheDocument();
    await expect(canvas.getByText('Also means')).toBeInTheDocument();
  },
};

/** A Same root word is a link: it searches for that word and opens its row. */
export const SameRootLink: Story = {
  args: { initialFiltersOpen: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // Tier 2 hides loquacious (tier 4); following the link clears the filter.
    await userEvent.click(canvas.getByRole('button', { name: 'Tier 2' }));
    await userEvent.click(await canvas.findByRole('button', { name: 'eloquent. Expand' }));
    await userEvent.click(
      await canvas.findByRole('link', { name: 'loquacious: show this word' }),
    );
    await expect(canvas.getByPlaceholderText('Search words and meanings')).toHaveValue(
      'loquacious',
    );
    await expect(
      await canvas.findByRole('button', { name: 'loquacious. Collapse' }),
    ).toBeInTheDocument();
    await expect(canvas.getByText('Filters')).toBeInTheDocument();
  },
};

/** An open row for a word with none of the extras: no empty labels. */
export const RowWithNoExtras: Story = {
  args: { words: [withoutExtras(word('quixotic')), word('ephemeral')] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'quixotic. Expand' }));
    await expect(await canvas.findByText('Memory hook')).toBeInTheDocument();
    await expect(canvas.queryByText('Similar')).not.toBeInTheDocument();
    await expect(canvas.queryByText('Origin')).not.toBeInTheDocument();
  },
};

/** Reporting starts in the "⋯" menu and opens the form in the row. */
export const ReportingFromRow: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText('ephemeral'));
    await userEvent.click(await canvas.findByRole('button', { name: 'More: ephemeral' }));
    // The menu is a modal, drawn outside the story's own element.
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await page.findByRole('menuitem', { name: 'Report a problem with ephemeral' }),
    );
    await expect(
      await canvas.findByText('What looks wrong with ephemeral?'),
    ).toBeInTheDocument();
  },
};

/** An open row can save its word; the screen does the writing. */
export const SavingFromRow: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText('ephemeral'));
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Save for later: ephemeral' }),
    );
    await expect(args.onToggleSave).toHaveBeenCalledWith(
      expect.objectContaining({ headword: 'ephemeral' }),
    );
  },
};

/** Search narrows on the headword and on the meaning, and the count follows. */
export const Searching: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByPlaceholderText('Search words and meanings'), 'short');
    await expect(await canvas.findByText('ephemeral')).toBeInTheDocument();
  },
};

/**
 * A search for a word that is not in the collection lists the words near it,
 * each with why: "practical" is a synonym of pragmatic and an antonym of
 * quixotic.
 */
export const NearbyWords: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByPlaceholderText('Search words and meanings'), 'practical');
    await expect(
      await canvas.findByRole('button', { name: 'pragmatic, similar to practical. Expand' }),
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole('button', { name: 'quixotic, opposite of practical. Expand' }),
    ).toBeInTheDocument();
  },
};

/**
 * A search for a word in the collection puts it first, then the words it
 * lists as similar or opposite and the words from the same root.
 */
export const WordAndItsNeighbours: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByPlaceholderText('Search words and meanings'), 'laconic');
    await expect(
      await canvas.findByRole('button', { name: 'loquacious, opposite of laconic. Expand' }),
    ).toBeInTheDocument();
  },
};

/** A typo still finds the word, marked as a close spelling. */
export const CloseSpelling: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByPlaceholderText('Search words and meanings'), 'ubiquitus');
    await expect(
      await canvas.findByRole('button', { name: 'ubiquitous, close spelling. Expand' }),
    ).toBeInTheDocument();
  },
};

/**
 * A Similar or Opposite word is a link. One that is not in the collection
 * becomes the search, which lists the words near it.
 */
export const RelatedWordLink: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole('button', { name: 'laconic. Expand' }));
    await userEvent.click(await canvas.findByRole('link', { name: 'terse: search for this word' }));
    await expect(canvas.getByPlaceholderText('Search words and meanings')).toHaveValue('terse');
    await expect(
      await canvas.findByRole('button', { name: 'laconic, similar to terse. Expand' }),
    ).toBeInTheDocument();
  },
};

/** A search that matches nothing. */
export const NoMatches: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByPlaceholderText('Search words and meanings'), 'zzzz');
    await expect(await canvas.findByText('No word matches that search.')).toBeInTheDocument();
  },
};

/** The filters, open: tier, status and part of speech. */
export const FiltersOpen: Story = {
  args: { initialFiltersOpen: true },
};

/** Choosing tier 2 keeps only the tier 2 words, and the button counts it. */
export const FilteredByTier: Story = {
  args: { initialFiltersOpen: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Tier 2' }));
    await expect(await canvas.findByText('Filters (1)')).toBeInTheDocument();
    await expect(canvas.getByText('pragmatic')).toBeInTheDocument();
    await expect(canvas.getByText('eloquent')).toBeInTheDocument();
    await expect(canvas.queryByText('ephemeral')).not.toBeInTheDocument();
  },
};

const learning: WordTracker = {
  wordId: word('laconic').wordId,
  status: 'learning',
  cleanDays: 2,
  answeredRecently: 3,
  mistakeRecently: false,
  latestRight: 3,
  latestCount: 3,
  answers: 3,
  rightAnswers: 3,
  firstAnsweredAt: '2026-01-14T09:00:00.000Z',
  lastAnsweredAt: '2026-01-18T09:00:00.000Z',
};

/** The status filter reads saved words and the word tracker. */
export const FilteredByStatus: Story = {
  args: {
    initialFiltersOpen: true,
    savedIds: new Set([word('quixotic').wordId]),
    trackers: new Map([[learning.wordId, learning]]),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Learning' }));
    await expect(await canvas.findByText('laconic')).toBeInTheDocument();
    await expect(canvas.queryByText('quixotic')).not.toBeInTheDocument();
  },
};

/** Filters that match nothing say so, and can be cleared. */
export const NoFilterMatches: Story = {
  args: { initialFiltersOpen: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Tier 1' }));
    await expect(await canvas.findByText('No word matches these filters.')).toBeInTheDocument();
    await expect(canvas.getByRole('button', { name: 'Clear filters' })).toBeInTheDocument();
  },
};

/** Fetching the collection. */
export const Loading: Story = {
  args: { words: undefined, isLoading: true },
};

/** A collection with nothing in it yet. */
export const EmptyCollection: Story = {
  args: { words: [] },
};
