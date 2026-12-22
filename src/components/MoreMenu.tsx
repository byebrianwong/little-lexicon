// The "⋯" button and the small menu it opens, for actions a reader needs
// rarely, such as reporting a problem.
//
// The menu is a Modal placed under the button, not a view inside the entry. A
// view inside would be covered by the next row of a list and cut off at the
// list's edge. The Modal also closes on a tap anywhere else, on Android's back
// button and on Escape.

import { useRef, useState } from 'react';
import { Modal, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { IconButton } from '@/components/ui';
import { Icon, type IconName } from '@/components/Icon';

export interface MenuItem {
  label: string;
  icon: IconName;
  /** Starts with the label. Says more, such as which word it is about. */
  accessibilityLabel?: string;
  onPress: () => void;
}

const ITEM_HEIGHT = 48;

export function MoreMenu({ label, items }: { label: string; items: MenuItem[] }) {
  const button = useRef<View>(null);
  const window = useWindowDimensions();
  // The button's place in the window while the menu is open.
  const [anchor, setAnchor] = useState<{ right: number; top: number; bottom: number } | null>(
    null,
  );
  const close = () => setAnchor(null);

  function open() {
    // measure, not measureInWindow: on Android the second leaves out the height
    // of the status bar, and the Modal starts above it.
    button.current?.measure((_x, _y, width, height, pageX, pageY) =>
      setAnchor({ right: pageX + width, top: pageY, bottom: pageY + height }),
    );
  }

  // Under the button, or above it when there is no room below.
  const height = items.length * ITEM_HEIGHT + 2;
  const top = !anchor
    ? 0
    : anchor.bottom + height + 8 > window.height
      ? anchor.top - height
      : anchor.bottom;

  return (
    <>
      <IconButton
        ref={button}
        icon="more"
        label={label}
        expanded={anchor !== null}
        onPress={open}
      />
      <Modal
        visible={anchor !== null}
        // In a browser the Modal is a dialog, and a dialog needs a name.
        aria-label={label}
        transparent
        animationType="none"
        // On Android, start at the top of the window, as the app does.
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={close}
      >
        {/* First, and raised above the closing area after it, so the keyboard
            and screen readers start on the menu. */}
        {anchor ? (
          <View
            accessibilityRole="menu"
            className="absolute z-10 min-w-[204px] rounded-[3px] border border-ink bg-paper"
            // Lines up with the dots, which sit 12 px inside the button.
            style={{ top, right: Math.max(8, window.width - anchor.right + 12) }}
          >
            {items.map((item) => (
              <Pressable
                key={item.label}
                accessibilityRole="menuitem"
                accessibilityLabel={item.accessibilityLabel ?? item.label}
                onPress={() => {
                  close();
                  item.onPress();
                }}
                style={{ height: ITEM_HEIGHT }}
                className="flex-row items-center gap-3 px-4 active:bg-paper-deep web:hover:bg-paper-deep"
              >
                <Icon name={item.icon} size={18} />
                {/* Wider than its words: Android 15 and later can drop the last
                    word of text in a box that only just fits it. */}
                <Text className="flex-grow font-serif text-[17px] leading-[24px] text-ink">
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close menu"
          onPress={close}
          className="absolute bottom-0 left-0 right-0 top-0 web:cursor-default"
        />
      </Modal>
    </>
  );
}
