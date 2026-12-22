import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import { View } from 'react-native';
import { expect, userEvent, within } from 'storybook/test';
import { ReportProblem, useWordReport, WordMoreMenu } from './ReportProblem';

const noop = () => {};

const meta = {
  title: 'Components/ReportProblem',
  component: ReportProblem,
  args: {
    headword: 'quixotic',
    status: 'open',
    reason: null,
    note: '',
    onCancel: noop,
    onReason: noop,
    onNote: noop,
    onSend: noop,
  },
  decorators: [
    (Story) => (
      <View style={{ width: 350 }}>
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof ReportProblem>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Open, before a reason is picked. Sending is off until one is. */
export const Open: Story = {};

/** A reason picked and a note typed. */
export const Filled: Story = {
  args: {
    reason: 'pronunciation',
    note: 'The stress should be on the second syllable.',
  },
};

export const Sending: Story = {
  args: { status: 'sending', reason: 'example' },
};

export const Failed: Story = {
  args: { status: 'error', reason: 'definition' },
};

export const Sent: Story = {
  args: { status: 'sent' },
};

/** A word's "⋯" menu with the form it opens, as a screen puts them together. */
function MenuAndForm() {
  const report = useWordReport({ wordId: 1, headword: 'abate', screen: 'browse' });
  return (
    <View style={{ minHeight: 120 }}>
      <View className="flex-row justify-end">
        <WordMoreMenu headword="abate" onReport={report.open} />
      </View>
      <ReportProblem {...report.form} />
    </View>
  );
}

/** The menu, open under its button. */
export const Menu: Story = {
  render: () => <MenuAndForm />,
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'More: abate' }),
    );
    // The menu is a modal, drawn outside the story's own element.
    const page = within(canvasElement.ownerDocument.body);
    await expect(await page.findByText('Report a problem')).toBeInTheDocument();
  },
};

/** The whole flow against the demo backend: menu, form, send. */
export const SendsAReport: Story = {
  render: () => <MenuAndForm />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(canvas.getByRole('button', { name: 'More: abate' }));
    await userEvent.click(await page.findByText('Report a problem'));
    await userEvent.click(await canvas.findByText('Example sentence'));
    await userEvent.click(canvas.getByText('Send report'));
    await expect(await canvas.findByText('Thanks. We will check this word.')).toBeInTheDocument();
  },
};
