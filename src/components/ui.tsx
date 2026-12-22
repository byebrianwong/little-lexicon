// Shared UI primitives for the Paper and Ink design. Screens compose these and
// should rarely need a raw Text or Pressable.
//
// The rules the primitives encode:
// - One serif, Newsreader. Weight comes from a family class
//   (font-serif-medium), never from fontWeight, because Android ignores weight
//   on a custom font.
// - Structure comes from hairline rules and type size, not boxes. There are no
//   cards and no shadows.
// - Ink is the only fill. The accent red marks answers, the active tab, saved
//   words, the text being read aloud and destructive actions.
// - Content sits in one centred column, at most 640 px wide, so the same
//   screens read well on a phone and in a desktop browser.

import { forwardRef } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
  type PressableProps,
  type TextInputProps,
  type TextProps,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
  type Edge,
} from 'react-native-safe-area-context';
import { useIsReading, wordClip } from '@/lib/nowReading';
import { colors } from '@/theme/colors';
import { Icon, type IconName } from './Icon';
import { tw } from './tw';

/** Joins class names, dropping empty ones. */
export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

/** The widest a column of text gets, in px. Wider than this is hard to read. */
export const COLUMN_MAX = 640;
const column = 'w-full max-w-[640px] self-center';

// ---------------------------------------------------------------------------
// Layout

/**
 * A full-window screen padded by the window's safe-area insets, read from the
 * provider rather than measured by a native view.
 *
 * Use it for anything shown as a full-screen modal (session, practice, speed
 * round, summary). A native SafeAreaView measures itself while such a screen
 * is still sliding up from the bottom, finds no overlap with the status bar,
 * and does not measure again, so the header ends up under the Dynamic Island.
 */
export function FullScreen({
  children,
  edges = ['top', 'bottom'],
}: {
  children: React.ReactNode;
  edges?: Edge[];
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      className="flex-1 bg-paper"
      style={{
        paddingTop: edges.includes('top') ? insets.top : 0,
        paddingBottom: edges.includes('bottom') ? insets.bottom : 0,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      {children}
    </View>
  );
}

export function Screen({
  children,
  scroll = false,
  edges = ['top', 'bottom'],
  insets = 'native',
  onRefresh,
  className,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  edges?: Edge[];
  /**
   * native measures the screen's real overlap with the status bar, which is
   * right for tabs and for a page-sheet modal that never reaches the top.
   * window uses the window's insets, which is right for a full-screen modal
   * (see FullScreen).
   */
  insets?: 'native' | 'window';
  /** Adds pull-to-refresh. Only applies to a scrolling screen. */
  onRefresh?: () => void;
  className?: string;
}) {
  const Frame = insets === 'window' ? FullScreen : NativeFrame;
  return (
    <Frame edges={edges}>
      {scroll ? (
        <ScrollView
          className="flex-1 bg-paper"
          contentContainerStyle={{ flexGrow: 1, paddingBottom: 48 }}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={false}
                onRefresh={onRefresh}
                tintColor={colors.ink}
              />
            ) : undefined
          }
        >
          <View className={tw(cx(column, 'px-6 pt-6'), className)}>{children}</View>
        </ScrollView>
      ) : (
        <View className={tw(cx(column, 'flex-1 px-6'), className)}>{children}</View>
      )}
    </Frame>
  );
}

function NativeFrame({ children, edges }: { children: React.ReactNode; edges?: Edge[] }) {
  return (
    <SafeAreaView className="flex-1 bg-paper" edges={edges}>
      {children}
    </SafeAreaView>
  );
}

/** Keeps its children in the centred reading column. */
export function Column({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <View className={tw(cx(column), className)}>{children}</View>;
}

export function Row({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <View className={tw(cx('flex-row items-center'), className)}>{children}</View>;
}

export function Spacer({ h = 12 }: { h?: number }) {
  return <View style={{ height: h }} />;
}

/** A hairline. `strong` draws it in ink, for the top of a section. */
export function Rule({
  strong = false,
  className,
}: {
  strong?: boolean;
  className?: string;
}) {
  return <View className={tw(cx('h-px', strong ? 'bg-ink' : 'bg-rule'), className)} />;
}

export function Divider() {
  return <Rule className="my-6" />;
}

/**
 * A titled block of a screen: an ink rule across the top, a small-caps label,
 * then the content. This is what a card would be in another design.
 */
export function Section({
  label,
  trailing,
  rule = 'ink',
  children,
  className,
}: {
  label?: string;
  /** Right-aligned beside the label: a count, a date range. */
  trailing?: React.ReactNode;
  /** ink for a main section; hairline for an aside inside one. */
  rule?: 'ink' | 'hairline';
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <View
      className={tw(
        cx('border-t pt-3', rule === 'ink' ? 'border-ink' : 'border-rule'),
        className,
      )}
    >
      {label ? (
        <View className="mb-3 flex-row items-baseline justify-between">
          <Label>{label}</Label>
          {typeof trailing === 'string' ? <Label>{trailing}</Label> : trailing}
        </View>
      ) : null}
      {children}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Type

type TextBits = { children: React.ReactNode; className?: string } & Omit<
  TextProps,
  'children'
>;

/** A screen title. */
export function H1({ children, className, ...rest }: TextBits) {
  return (
    <Text
      className={tw(
        cx('font-serif-medium text-[34px] leading-[40px] tracking-[-0.3px] text-ink'),
        className,
      )}
      {...rest}
    >
      {children}
    </Text>
  );
}

export function H2({ children, className, ...rest }: TextBits) {
  return (
    <Text
      className={tw(
        cx('font-serif-medium text-[24px] leading-[30px] text-ink'),
        className,
      )}
      {...rest}
    >
      {children}
    </Text>
  );
}

/** A word being learned, set large. */
export function Headword({
  children,
  size = 'lg',
  className,
  ...rest
}: TextBits & { size?: 'lg' | 'md' }) {
  return (
    <Text
      className={tw(
        cx(
          'font-serif-medium tracking-[-0.4px] text-ink',
          size === 'lg' ? 'text-[44px] leading-[50px]' : 'text-[34px] leading-[40px]',
        ),
        className,
      )}
      {...rest}
    >
      {children}
    </Text>
  );
}

export function Body({ children, className, ...rest }: TextBits) {
  return (
    <Text
      className={tw(cx('font-serif text-[18px] leading-[26px] text-ink'), className)}
      {...rest}
    >
      {children}
    </Text>
  );
}

/** Secondary text: explanations, counts, captions. */
export function Muted({ children, className, ...rest }: TextBits) {
  return (
    <Text
      className={tw(cx('font-serif text-[16px] leading-[23px] text-graphite'), className)}
      {...rest}
    >
      {children}
    </Text>
  );
}

/** Secondary text set in italic: asides, example sentences, status lines. */
export function Note({ children, className, ...rest }: TextBits) {
  return (
    <Text
      className={tw(
        cx('font-serif-italic text-[16px] leading-[23px] text-graphite'),
        className,
      )}
      {...rest}
    >
      {children}
    </Text>
  );
}

/** Small capitals. Names a section or a number; never carries a sentence. */
export function Label({
  children,
  tone = 'graphite',
  className,
  ...rest
}: TextBits & { tone?: 'graphite' | 'ink' | 'accent' }) {
  return (
    <Text
      className={tw(
        cx(
          'font-serif-medium text-[12px] leading-[16px] uppercase tracking-[1.7px]',
          tone === 'accent'
            ? 'text-accent'
            : tone === 'ink'
              ? 'text-ink'
              : 'text-graphite',
        ),
        className,
      )}
      {...rest}
    >
      {children}
    </Text>
  );
}

/**
 * A number with a small-caps label under it. With `onPress` it opens what it
 * counts, and an arrow after the label says so.
 */
export function Stat({
  value,
  label,
  onPress,
  accessibilityLabel,
  className,
}: {
  value: string | number;
  label: string;
  onPress?: () => void;
  /** For a tappable stat: what it counts and what a tap does. */
  accessibilityLabel?: string;
  className?: string;
}) {
  const number = (
    <Text className="font-serif-medium text-[34px] leading-[38px] text-ink">{value}</Text>
  );
  if (!onPress) {
    return (
      <View className={tw(cx('flex-1 gap-1'), className)}>
        {number}
        <Label>{label}</Label>
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      // The padding gives the press and hover fill some room; the negative
      // margin keeps the number lined up with a plain Stat.
      className={tw(
        cx(
          '-mx-2 -my-1 flex-1 gap-1 rounded-[3px] px-2 py-1 active:bg-paper-deep web:hover:bg-paper-deep',
        ),
        className,
      )}
    >
      {number}
      <View className="flex-row items-center gap-1">
        <Label>{label}</Label>
        <Icon name="arrow-right" size={12} color={colors.graphite} />
      </View>
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Controls

type ButtonProps = PressableProps & {
  title: string;
  /**
   * primary: ink block, one per screen. secondary: ink outline. ghost: an
   * underlined text link. danger: accent outline, for destructive actions.
   */
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  /** An icon after the title; the title then sits at the left edge. */
  trailingIcon?: IconName;
  /** An icon in place of the title. The title is then only the spoken name. */
  icon?: IconName;
  loading?: boolean;
  className?: string;
};

export const Button = forwardRef<View, ButtonProps>(function Button(
  { title, variant = 'primary', trailingIcon, icon, loading, disabled, className, ...rest },
  ref,
) {
  const isDisabled = disabled || loading;
  const box =
    variant === 'primary'
      ? 'bg-ink active:bg-ink-soft web:hover:bg-ink-soft'
      : variant === 'secondary'
        ? 'border border-ink active:bg-paper-deep web:hover:bg-paper-deep'
        : variant === 'danger'
          ? 'border border-accent active:bg-paper-deep web:hover:bg-paper-deep'
          : 'active:opacity-60 web:hover:opacity-70';
  const textColor =
    variant === 'primary'
      ? 'text-paper'
      : variant === 'danger'
        ? 'text-accent'
        : 'text-ink';
  const iconColor =
    variant === 'primary'
      ? colors.paper
      : variant === 'danger'
        ? colors.accent
        : colors.ink;

  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      // The title is also the name, so a button that swaps its text for a
      // spinner while loading still says what it is.
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      disabled={isDisabled}
      className={tw(
        cx(
          'min-h-[52px] flex-row items-center rounded-[3px] px-5',
          trailingIcon ? 'justify-between' : 'justify-center',
          box,
          isDisabled && 'opacity-40',
        ),
        className,
      )}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={iconColor} accessibilityLabel="Loading" />
      ) : icon ? (
        <Icon name={icon} size={22} color={iconColor} />
      ) : (
        <>
          <Text
            className={cx(
              'font-serif-medium text-[18px] leading-[24px]',
              textColor,
              variant === 'ghost' && 'underline',
            )}
          >
            {title}
          </Text>
          {trailingIcon ? <Icon name={trailingIcon} color={iconColor} /> : null}
        </>
      )}
    </Pressable>
  );
});

/**
 * Keeps Android 15 and later from dropping the last word of a row's hint.
 *
 * React Native measures text by letter widths, but Android draws it by the ink,
 * and an italic r or t leans past its letter width. The text is then a pixel or
 * two wider than its box, so the last word wraps to a second line that is never
 * shown ("no timer" became "no"). Android counts a trailing space when it
 * measures and ignores it when it breaks lines, so the space makes the box wide
 * enough. The negative margin on the hint is the width of that space, which
 * keeps the words against the edge of the row.
 *
 * React Native fixes this in https://github.com/react/react-native/pull/58280.
 * Remove the space and the margin once the app is on a version that has it.
 */
const HINT_SLACK = Platform.OS === 'android' ? ' ' : '';

/**
 * A full-width row in a list of actions, separated by hairlines. The title is
 * the action; `detail` is an italic aside at the right.
 */
export function ListRow({
  title,
  detail,
  onPress,
  emphasis = false,
  last = false,
  showArrow = false,
  tone = 'ink',
  accessibilityLabel,
}: {
  title: string;
  detail?: string;
  onPress: () => void;
  /** The main action in the list, set in medium weight. */
  emphasis?: boolean;
  /** Draws the closing rule under the final row. */
  last?: boolean;
  showArrow?: boolean;
  /** accent for a destructive action such as deleting the account. */
  tone?: 'ink' | 'accent';
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      className={cx(
        'min-h-[58px] flex-row items-center justify-between gap-4 border-t border-rule active:bg-paper-deep web:hover:bg-paper-deep',
        last && 'border-b',
      )}
    >
      <Text
        className={cx(
          'flex-shrink text-[21px] leading-[28px]',
          tone === 'accent' ? 'text-accent' : 'text-ink',
          emphasis ? 'font-serif-medium' : 'font-serif',
        )}
      >
        {title}
      </Text>
      {detail ? (
        <Note className="text-[15px] android:-mr-[3.5px]">
          {detail}
          {HINT_SLACK}
        </Note>
      ) : null}
      {showArrow ? <Icon name="arrow-right" /> : null}
    </Pressable>
  );
}

/** One option in a set: a daily goal, an interest, a reminder time. */
export function Choice({
  label,
  selected,
  onPress,
  accessibilityLabel,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** For a label that is unclear read alone, such as a bare number. */
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      // Which option is on matters, and fill alone does not reach a screen
      // reader.
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected }}
      className={cx(
        'min-h-[44px] justify-center rounded-[3px] border px-4',
        selected
          ? 'border-ink bg-ink'
          : 'border-line active:bg-paper-deep web:hover:bg-paper-deep',
      )}
    >
      <Text
        className={cx(
          'font-serif-medium text-[16px] leading-[22px]',
          selected ? 'text-paper' : 'text-ink',
        )}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function ChoiceGroup({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <View className={tw(cx('flex-row flex-wrap gap-2'), className)}>{children}</View>
  );
}

type TextFieldProps = TextInputProps & {
  /** line: an underline, for single answers. box: a ruled box, for sentences. */
  variant?: 'line' | 'box';
  className?: string;
};

export const TextField = forwardRef<TextInput, TextFieldProps>(function TextField(
  { variant = 'line', className, ...rest },
  ref,
) {
  return (
    <TextInput
      ref={ref}
      placeholderTextColor={colors.graphite}
      // Focus is shown by the field's own rule: the underline doubles and
      // turns red, or the box's border doubles in ink. The browser's default
      // outline is turned off because it drew a box around an underline and
      // sat flush against the text.
      //
      // Padding drops by 1 on focus so the thicker border does not move
      // anything. The focused padding is set per platform because px-3 and
      // py-3 are 12 px on web but 10.5 points on iOS and Android, where
      // NativeWind's rem is 14. So focused padding is 11 on web and 9.5 on
      // native. The native box uses px- and py- rather than p-: NativeWind
      // turns p-[...] into React Native's padding, which loses to the
      // paddingTop and paddingLeft that px-3 and py-3 set.
      //
      // ios:leading-none is there because React Native on iOS reuses native
      // inputs. A line field that takes over a box's input keeps the box's line
      // height on its placeholder, which puts the placeholder about 4 points
      // below where typed text will appear. A line height set here replaces the
      // leftover one. It equals the font size, which is already Newsreader's
      // line height on iOS, so nothing else moves.
      className={tw(
        cx(
          'font-serif text-[20px] text-ink web:outline-none',
          variant === 'line'
            ? 'border-b border-ink py-3 ios:leading-none focus:border-b-2 focus:border-accent web:focus:pb-[11px] native:focus:pb-[9.5px]'
            : 'min-h-[110px] rounded-[3px] border border-line px-3 py-3 leading-[28px] focus:border-2 focus:border-ink web:focus:p-[11px] native:focus:px-[9.5px] native:focus:py-[9.5px]',
        ),
        className,
      )}
      style={variant === 'box' ? { textAlignVertical: 'top' } : undefined}
      {...rest}
    />
  );
});

/** A 44 px square button holding one icon. The label is for screen readers. */
export const IconButton = forwardRef<
  View,
  {
    icon: IconName;
    label: string;
    onPress: () => void;
    /** accent for something that is on, such as a saved word. */
    tone?: 'ink' | 'accent';
    /** For a button that opens and closes a menu. */
    expanded?: boolean;
    className?: string;
  }
>(function IconButton({ icon, label, onPress, tone = 'ink', expanded, className }, ref) {
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={label}
      // Reaches the browser as well as native; React Native Web ignores
      // accessibilityState.
      aria-expanded={expanded}
      onPress={onPress}
      className={tw(
        cx(
          // Not h-11 w-11: rem is 14 on native, which would make it 38.5.
          'h-[44px] w-[44px] items-center justify-center rounded-full active:bg-paper-deep web:hover:bg-paper-deep',
        ),
        className,
      )}
    >
      <Icon name={icon} color={tone === 'accent' ? colors.accent : colors.ink} />
    </Pressable>
  );
});

/**
 * The pronunciation guide with a speaker button right after it, for the line
 * that starts with the headword. The guide and the button are one flex item,
 * so they wrap to a new line together. A flex row takes its baseline from its
 * first child, so the guide still lines up with the headword's baseline.
 */
export function Pronunciation({
  ipa,
  headword,
  wordId,
  onPress,
  className,
}: {
  ipa: string | null;
  headword: string;
  /** Turns the speaker red while this word is being read out. */
  wordId?: number;
  onPress: () => void;
  className?: string;
}) {
  const reading = useIsReading(wordId === undefined ? null : wordClip(wordId));
  return (
    <View
      // With no guide there is no text to give a baseline, so centre the
      // button on the line instead.
      className={tw(cx('flex-row items-center', !ipa && 'self-center'), className)}
    >
      {ipa ? <Muted>{ipa}</Muted> : null}
      <IconButton
        icon="speaker"
        label={`Hear ${headword}`}
        tone={reading ? 'accent' : 'ink'}
        onPress={onPress}
      />
    </View>
  );
}

/** A small underlined action with an optional icon, such as "Sentence". */
export function TextButton({
  label,
  icon,
  onPress,
  accessibilityLabel,
  role = 'button',
  expanded,
  className,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  accessibilityLabel?: string;
  /** link for one that takes the reader to another word or place. */
  role?: 'button' | 'link';
  /** For a toggle that shows and hides something below it. */
  expanded?: boolean;
  className?: string;
}) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel ?? label}
      // aria-expanded reaches the browser as well as native; React Native
      // Web ignores accessibilityState.
      aria-expanded={expanded}
      onPress={onPress}
      className={tw(
        cx(
          'min-h-[44px] flex-row items-center gap-2 self-start active:opacity-60 web:hover:opacity-70',
        ),
        className,
      )}
    >
      {icon ? <Icon name={icon} size={18} /> : null}
      <Text className="font-serif-medium text-[16px] leading-[22px] text-ink underline">
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Progress as a thin line: a hairline track with an ink fill. Three pixels is
 * enough to read at a glance without turning the screen into a dashboard.
 */
export function ProgressBar({
  fraction,
  tone = 'ink',
}: {
  fraction: number;
  tone?: 'ink' | 'accent';
}) {
  const pct = Math.round(Math.min(1, Math.max(0, fraction)) * 100);
  return (
    <View className="h-[3px] w-full bg-rule">
      <View
        className={cx('h-[3px]', tone === 'accent' ? 'bg-accent' : 'bg-ink')}
        style={{ width: `${pct}%` }}
      />
    </View>
  );
}

export function Spinner({ size = 'small' }: { size?: 'small' | 'large' }) {
  // A spinner renders as a progress bar, which needs a name.
  return (
    <ActivityIndicator color={colors.ink} size={size} accessibilityLabel="Loading" />
  );
}

// ---------------------------------------------------------------------------
// Whole-screen states

/** A full screen with one centred thing on it, such as a spinner. */
export function CenterScreen({ children }: { children: React.ReactNode }) {
  return (
    <FullScreen>
      <View className="flex-1 items-center justify-center">{children}</View>
    </FullScreen>
  );
}

/**
 * A screen with nothing to show and something to do next: an empty
 * collection, a finished queue. Left-aligned like a page of text.
 */
export function EmptyState({
  label,
  title,
  children,
  actions,
}: {
  label?: string;
  title: string;
  /** The explanation, usually one or two sentences. */
  children?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <FullScreen>
      <View className="flex-1 w-full max-w-[480px] self-center justify-center px-6">
        {label ? <Label className="mb-2">{label}</Label> : null}
        <H1>{title}</H1>
        {children ? <View className="mt-3">{children}</View> : null}
        {actions ? <View className="mt-8 gap-3">{actions}</View> : null}
      </View>
    </FullScreen>
  );
}

/**
 * The top bar of a full-screen activity (session, practice, speed round): a
 * close button, something in the middle, and a short status at the right.
 */
export function RunnerHeader({
  closeLabel,
  onClose,
  children,
  status,
}: {
  closeLabel: string;
  onClose: () => void;
  children?: React.ReactNode;
  status?: string;
}) {
  return (
    <View className={cx(column, 'flex-row items-center gap-3 px-4 pt-2')}>
      <IconButton icon="close" label={closeLabel} onPress={onClose} />
      <View className="flex-1">{children}</View>
      {status ? <Note className="min-w-[48px] pr-2 text-right">{status}</Note> : null}
    </View>
  );
}
