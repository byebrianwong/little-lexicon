import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import { View } from 'react-native';
import { expect, userEvent, within } from 'storybook/test';
import { definitionClip } from '@/lib/nowReading';
import { beingRead, column } from '@/stories/decorators';
import { word } from '@/stories/fixtures';
import { DefinitionLine, ExampleStepper, HookLine } from './ReadAloud';

const WORD = word('ephemeral');
const SENSE = WORD.senses[0]!;
const EXAMPLES = SENSE.examples;

function Entry({ soundEnabled = true }: { soundEnabled?: boolean }) {
  return (
    <View style={{ gap: 12 }}>
      <DefinitionLine sense={SENSE} soundEnabled={soundEnabled} />
      <ExampleStepper examples={EXAMPLES} soundEnabled={soundEnabled} />
      <HookLine word={WORD} soundEnabled={soundEnabled} />
    </View>
  );
}

const meta = {
  title: 'Components/ReadAloud',
  component: Entry,
  decorators: [column],
} satisfies Meta<typeof Entry>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The definition is being read, so it is red until it ends. */
export const BeingRead: Story = {
  decorators: [beingRead(definitionClip(SENSE.senseId))],
};

/** The dots step to the next example. */
export const NextExample: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('button', { name: `Next example, 2 of ${EXAMPLES.length}` }),
    );
    await expect(
      canvas.getByRole('button', { name: `Hear the sentence: ${EXAMPLES[1]!.text}` }),
    ).toBeInTheDocument();
  },
};
