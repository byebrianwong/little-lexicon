// The bookmark that saves a word for later, on every screen that shows one.
// An outline means not saved; filled and red means saved. The Discover feed
// has its own larger button for the same thing.
//
// It only draws the state and reports the tap. The screen keeps the saved
// words (useSavedWords) and passes them down.

import { IconButton } from '@/components/ui';

export function SaveWordButton({
  headword,
  saved,
  onPress,
  className,
}: {
  headword: string;
  saved: boolean;
  onPress: () => void;
  className?: string;
}) {
  return (
    <IconButton
      icon={saved ? 'bookmark-filled' : 'bookmark'}
      tone={saved ? 'accent' : 'ink'}
      // The icon has no visible text, so the label says the state, the word
      // and what a tap does.
      label={
        saved ? `Saved: ${headword}. Remove it from saved words` : `Save for later: ${headword}`
      }
      onPress={onPress}
      className={className}
    />
  );
}
