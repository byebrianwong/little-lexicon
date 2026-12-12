// Stands in for React Native's TextInput when the Chromatic CLI builds Storybook
// for capture (see metro.config.js). It renders the real TextInput with two
// props forced:
//
// - caretHidden: a focused field shows a blinking cursor, so a snapshot caught
//   it in one build and not the next (6 of 9 changes in Chromatic build 2).
// - showSoftInputOnFocus={false}: a focused field opens the keyboard, and the
//   iOS simulator showed its one-time "slide to type" tip in one build and the
//   keys in the next.
//
// The field still takes focus, so focus styles stay in the snapshot. Storybook
// browsing on a phone and the app itself use the real TextInput.

import type { ComponentProps } from 'react';

// Required by its file path, which the stub in metro.config.js does not match,
// so this gets the real component.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const RealTextInput = require('react-native/Libraries/Components/TextInput/TextInput')
  .default as typeof import('react-native').TextInput;

type Props = ComponentProps<typeof RealTextInput>;

// React 19 passes ref as an ordinary prop, so spreading props forwards it.
function TextInputForCapture(props: Props) {
  return <RealTextInput {...props} caretHidden showSoftInputOnFocus={false} />;
}

// Keep the statics (State and the rest) that other code reads from TextInput.
export default Object.assign(TextInputForCapture, RealTextInput);
