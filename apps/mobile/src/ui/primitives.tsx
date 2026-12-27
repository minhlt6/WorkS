import { forwardRef, useMemo, useState, type ComponentProps, type ReactNode } from 'react';
import Feather from '@expo/vector-icons/Feather';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useLanguageStore } from '../store/language.store';
import { bp, fontFor, radius, space, useTheme, type ColorPalette, type Weight } from './theme';

export type IconName = ComponentProps<typeof Feather>['name'];

/* ---------- Chữ ---------- */

const SCALE = {
  display: { size: 30, line: 38, weight: 700 },
  h1: { size: 23, line: 31, weight: 700 },
  h2: { size: 17, line: 25, weight: 600 },
  h3: { size: 15, line: 22, weight: 600 },
  body: { size: 14, line: 22, weight: 400 },
  strong: { size: 14, line: 22, weight: 600 },
  label: { size: 13, line: 18, weight: 500 },
  small: { size: 13, line: 19, weight: 400 },
  tiny: { size: 12, line: 16, weight: 500 },
} as const satisfies Record<string, { size: number; line: number; weight: Weight }>;

export type TextVariant = keyof typeof SCALE;

export interface TProps extends TextProps {
  variant?: TextVariant;
  tone?: keyof ColorPalette;
  weight?: Weight;
}

function ResponsiveHeadingText({
  variant,
  tone,
  weight,
  style,
  ...rest
}: TProps & { variant: 'display' | 'h1' | 'h2'; tone: keyof ColorPalette }) {
  const language = useLanguageStore((s) => s.language);
  const { color } = useTheme();
  const { width } = useWindowDimensions();
  const s = SCALE[variant];
  const compact = width < bp.compact;
  const narrow = width < bp.tablet;

  let size: number = s.size;
  let line: number = s.line;
  if (variant === 'display') {
    size = compact ? 23 : narrow ? 26 : s.size;
    line = compact ? 30 : narrow ? 34 : s.line;
  } else if (variant === 'h1') {
    size = compact ? 18.5 : narrow ? 20.5 : s.size;
    line = compact ? 25 : narrow ? 28 : s.line;
  } else if (variant === 'h2') {
    size = compact ? 15.5 : s.size;
    line = compact ? 22 : s.line;
  }

  return (
    <Text
      accessibilityRole="header"
      {...rest}
      style={[
        { fontSize: size, lineHeight: line, color: color[tone] },
        Platform.OS === 'web' && ({ overflowWrap: 'anywhere' } as TextStyle),
        fontFor(weight ?? s.weight, language),
        style,
      ]}
    />
  );
}

export function T({ variant = 'body', tone = 'ink', weight, style, ...rest }: TProps) {
  const language = useLanguageStore((s) => s.language);
  const { color } = useTheme();
  if (variant === 'display' || variant === 'h1' || variant === 'h2') {
    return (
      <ResponsiveHeadingText
        variant={variant}
        tone={tone}
        weight={weight}
        style={style}
        {...rest}
      />
    );
  }

  const s = SCALE[variant];
  return (
    <Text
      {...rest}
      style={[
        { fontSize: s.size, lineHeight: s.line, color: color[tone] },
        Platform.OS === 'web' && ({ overflowWrap: 'anywhere' } as TextStyle),
        fontFor(weight ?? s.weight, language),
        style,
      ]}
    />
  );
}

export function Icon({
  name,
  size = 16,
  tone = 'inkSoft',
}: {
  name: IconName;
  size?: number;
  tone?: keyof ColorPalette;
}) {
  const { color } = useTheme();
  return <Feather name={name} size={size} color={color[tone]} />;
}

/* ---------- Bề mặt nhấn được ---------- */

type Interaction = { pressed: boolean; hovered?: boolean };

export function Tap({
  style,
  ...rest
}: Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle> | ((s: Interaction) => StyleProp<ViewStyle>);
}) {
  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      style={(state) => (typeof style === 'function' ? style(state as Interaction) : style)}
    />
  );
}

type ButtonKind = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';
const BTN_HEIGHT: Record<ButtonSize, number> = { sm: 34, md: 40, lg: 46 };

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  kind?: ButtonKind;
  size?: ButtonSize;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  full?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  size = 'md',
  icon,
  loading,
  disabled,
  full,
  testID,
  style,
}: ButtonProps) {
  const { color } = useTheme();
  const styles = usePrimitiveStyles(color);
  const off = disabled || loading;
  const fg: keyof ColorPalette =
    kind === 'primary' ? 'onDark' : kind === 'danger' ? 'danger' : kind === 'ghost' ? 'primary' : 'ink';
  return (
    <Tap
      testID={testID}
      disabled={off}
      accessibilityState={{ disabled: Boolean(off), busy: Boolean(loading) }}
      onPress={onPress}
      style={({ pressed, hovered }) => [
        styles.button,
        { minHeight: BTN_HEIGHT[size], paddingVertical: 4, paddingHorizontal: size === 'sm' ? 12 : 16 },
        kind === 'primary' && { backgroundColor: hovered || pressed ? color.primaryHover : color.primary },
        kind === 'secondary' && {
          backgroundColor: hovered || pressed ? color.sunken : color.surface,
          borderWidth: 1,
          borderColor: color.lineStrong,
        },
        kind === 'ghost' && (hovered || pressed) && { backgroundColor: color.shoal },
        kind === 'danger' && (hovered || pressed) && { backgroundColor: color.dangerBg },
        full && { alignSelf: 'stretch' },
        off && { opacity: 0.5 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={color[fg]} />
      ) : icon ? (
        <Icon name={icon} size={size === 'sm' ? 14 : 16} tone={fg} />
      ) : null}
      <T variant={size === 'sm' ? 'label' : 'strong'} weight={600} tone={fg} style={{ flexShrink: 1, textAlign: 'center' }}>
        {label}
      </T>
    </Tap>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  tone = 'inkSoft',
  active,
  disabled,
  testID,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
  tone?: keyof ColorPalette;
  active?: boolean;
  disabled?: boolean;
  testID?: string;
}) {
  const { color } = useTheme();
  const styles = usePrimitiveStyles(color);
  return (
    <Tap
      testID={testID}
      accessibilityLabel={label}
      disabled={disabled}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed, hovered }) => [
        styles.iconButton,
        (hovered || pressed || active) && { backgroundColor: active ? color.shoal : color.sunken },
        disabled && { opacity: 0.35 },
      ]}
    >
      <Icon name={icon} size={17} tone={active ? 'primary' : tone} />
    </Tap>
  );
}

/* ---------- Nhập liệu ---------- */

export function getInputBase(c: ColorPalette): ViewStyle & TextStyle {
  return {
    height: 42,
    minWidth: 0,
    maxWidth: '100%',
    borderWidth: 1,
    borderColor: c.lineStrong,
    borderRadius: radius.md,
    backgroundColor: c.surface,
    paddingHorizontal: 12,
    color: c.ink,
    fontSize: 14,
  };
}

export const Input = forwardRef<TextInput, TextInputProps & { invalid?: boolean; bare?: boolean }>(
  function Input({ invalid, bare, style, onFocus, onBlur, multiline, ...rest }, ref) {
    const language = useLanguageStore((s) => s.language);
    const { color } = useTheme();
    const styles = usePrimitiveStyles(color);
    const [focused, setFocused] = useState(false);
    const focusRing = useMemo(
      () => ({ boxShadow: `0 0 0 3px ${color.shoal}` }) as ViewStyle,
      [color.shoal],
    );
    return (
      <TextInput
        ref={ref}
        multiline={multiline}
        placeholderTextColor={color.inkMuted}
        {...rest}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          getInputBase(color),
          !bare && { width: '100%' },
          fontFor(400, language),
          Platform.OS === 'web' && ({ outlineStyle: 'none' } as object),
          multiline && { height: undefined, minHeight: 96, paddingVertical: 10, textAlignVertical: 'top' },
          bare
            ? { borderWidth: 0, backgroundColor: 'transparent', paddingHorizontal: 0 }
            : focused && [styles.focus, Platform.OS === 'web' && focusRing],
          invalid && { borderColor: color.danger },
          style,
        ]}
      />
    );
  },
);

export function Field({
  label,
  hint,
  error,
  children,
  style,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ gap: 6, minWidth: 0, maxWidth: '100%', flexShrink: 1 }, style]}>
      <T variant="label">{label}</T>
      {children}
      {error ? (
        <T variant="small" tone="danger" accessibilityRole="alert">
          {error}
        </T>
      ) : hint ? (
        <T variant="small" tone="inkMuted">
          {hint}
        </T>
      ) : null}
    </View>
  );
}

export function Switch({
  value,
  onToggle,
  label,
  testID,
}: {
  value: boolean;
  onToggle: () => void;
  label: string;
  testID?: string;
}) {
  const { color } = useTheme();
  const styles = usePrimitiveStyles(color);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      aria-checked={value}
      hitSlop={8}
      onPress={onToggle}
      style={[styles.track, value && { backgroundColor: color.ok }]}
    >
      <View style={[styles.thumb, value && { transform: [{ translateX: 18 }] }]} />
    </Pressable>
  );
}

export function Checkbox({
  checked,
  onToggle,
  label,
  style,
  testID,
}: {
  checked: boolean;
  onToggle: () => void;
  label: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { color } = useTheme();
  const styles = usePrimitiveStyles(color);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      aria-checked={checked}
      onPress={onToggle}
      style={[styles.checkRow, style]}
    >
      <View style={[styles.checkBox, checked && { backgroundColor: color.primary, borderColor: color.primary }]}>
        {checked && <Icon name="check" size={13} tone="onDark" />}
      </View>
      <T variant="small" style={{ flex: 1 }}>
        {label}
      </T>
    </Pressable>
  );
}

/* ---------- Nhãn, chip, tab ---------- */

export type BadgeTone = 'neutral' | 'primary' | 'info' | 'urgent' | 'ok' | 'sand' | 'danger';

function getBadgePalette(
  c: ColorPalette,
  tone: BadgeTone,
): { bg: string; fg: keyof ColorPalette } {
  switch (tone) {
    case 'primary':
    case 'info':
      return { bg: c.shoal, fg: 'primary' };
    case 'urgent':
      return { bg: c.urgentBg, fg: 'urgent' };
    case 'ok':
      return { bg: c.okBg, fg: 'ok' };
    case 'sand':
      return { bg: c.sandBg, fg: 'sand' };
    case 'danger':
      return { bg: c.dangerBg, fg: 'danger' };
    default:
      return { bg: c.sunken, fg: 'inkSoft' };
  }
}

export function Badge({ label, tone = 'neutral', icon }: { label: string; tone?: BadgeTone; icon?: IconName }) {
  const { color } = useTheme();
  const styles = usePrimitiveStyles(color);
  const c = getBadgePalette(color, tone);
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      {icon && <Icon name={icon} size={12} tone={c.fg} />}
      <T variant="tiny" tone={c.fg} style={{ flexShrink: 1 }}>
        {label}
      </T>
    </View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  onRemove,
  icon,
  testID,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  onRemove?: () => void;
  icon?: IconName;
  testID?: string;
}) {
  const { color } = useTheme();
  const styles = usePrimitiveStyles(color);
  const press = onPress ?? onRemove;
  return (
    <Tap
      testID={testID}
      accessibilityState={{ selected: Boolean(selected) }}
      onPress={press}
      style={({ hovered, pressed }) => [
        styles.chip,
        (hovered || pressed) && { borderColor: color.primary },
        selected && { backgroundColor: color.shoal, borderColor: color.primary },
      ]}
    >
      {icon && <Icon name={icon} size={13} tone={selected ? 'primary' : 'inkSoft'} />}
      <T variant="label" tone={selected ? 'primary' : 'ink'} style={{ flexShrink: 1 }}>
        {label}
      </T>
      {onRemove &&
        (onPress ? (
          <Tap accessibilityLabel={`× ${label}`} hitSlop={8} onPress={onRemove}>
            <Icon name="x" size={13} tone="inkMuted" />
          </Tap>
        ) : (
          <Icon name="x" size={13} tone={selected ? 'primary' : 'inkMuted'} />
        ))}
    </Tap>
  );
}

export interface TabItem<K extends string> {
  key: K;
  label: string;
  testID?: string;
}

export function Tabs<K extends string>({
  items,
  value,
  onChange,
}: {
  items: readonly TabItem<K>[];
  value: K;
  onChange: (key: K) => void;
}) {
  const { color } = useTheme();
  const styles = usePrimitiveStyles(color);
  return (
    <ScrollView
      horizontal
      accessibilityRole="tablist"
      showsHorizontalScrollIndicator={false}
      style={styles.tabBar}
      contentContainerStyle={styles.tabs}
    >
      {items.map((item) => {
        const on = item.key === value;
        return (
          <Tap
            key={item.key}
            testID={item.testID}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(item.key)}
            style={({ hovered }) => [
              styles.tab,
              hovered && !on && { borderBottomColor: color.lineStrong },
              on && { borderBottomColor: color.primary },
            ]}
          >
            <T variant="strong" weight={on ? 600 : 500} tone={on ? 'primary' : 'inkSoft'}>
              {item.label}
            </T>
          </Tap>
        );
      })}
    </ScrollView>
  );
}

export function Segmented<K extends string>({
  items,
  value,
  onChange,
  full,
}: {
  items: readonly TabItem<K>[];
  value: K;
  onChange: (key: K) => void;
  full?: boolean;
}) {
  const { color } = useTheme();
  const styles = usePrimitiveStyles(color);
  return (
    <View accessibilityRole="radiogroup" style={[styles.segmented, full && { alignSelf: 'stretch' }]}>
      {items.map((item) => {
        const on = item.key === value;
        return (
          <Tap
            key={item.key}
            testID={item.testID}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(item.key)}
            style={[styles.segment, full && { flex: 1 }, on && styles.segmentOn]}
          >
            <T
              variant="label"
              weight={on ? 600 : 500}
              tone={on ? 'primary' : 'inkSoft'}
              style={{ textAlign: 'center' }}
            >
              {item.label}
            </T>
          </Tap>
        );
      })}
    </View>
  );
}

/* ---------- Khối bố cục ---------- */

export function Card({ children, style, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  const { color } = useTheme();
  const styles = usePrimitiveStyles(color);
  const { width } = useWindowDimensions();
  const compact = width < bp.compact;
  const tablet = width >= bp.tablet;
  return (
    <View
      testID={testID}
      style={[
        styles.card,
        {
          padding: compact ? 14 : tablet ? space.xl : space.lg,
          gap: compact ? space.md : space.lg,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Row({
  children,
  gap = space.sm,
  wrap,
  style,
}: {
  children: ReactNode;
  gap?: number;
  wrap?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[
        { flexDirection: 'row', alignItems: 'center', gap, minWidth: 0, maxWidth: '100%' },
        wrap && { flexWrap: 'wrap' },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Divider() {
  const { color } = useTheme();
  return <View style={{ height: 1, backgroundColor: color.line }} />;
}

export function SectionTitle({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <Row style={{ alignItems: 'flex-start', justifyContent: 'space-between' }} gap={space.md} wrap>
      <View style={{ flexShrink: 1, flexGrow: 1, flexBasis: 200, minWidth: 0, gap: 2 }}>
        <T variant="h2">{title}</T>
        {sub ? (
          <T variant="small" tone="inkMuted" style={{ maxWidth: 680 }}>
            {sub}
          </T>
        ) : null}
      </View>
      {action ? <View style={{ maxWidth: '100%', flexShrink: 1 }}>{action}</View> : null}
    </Row>
  );
}

const NOTICE_ICON: Record<'ok' | 'danger' | 'sand' | 'primary' | 'info', IconName> = {
  ok: 'check-circle',
  danger: 'alert-circle',
  sand: 'alert-triangle',
  primary: 'info',
  info: 'info',
};

export function Notice({
  tone = 'primary',
  title,
  children,
  onClose,
  closeLabel = '×',
}: {
  tone?: 'ok' | 'danger' | 'sand' | 'primary' | 'info';
  title?: string;
  children?: ReactNode;
  onClose?: () => void;
  closeLabel?: string;
}) {
  const { color } = useTheme();
  const styles = usePrimitiveStyles(color);
  const c = getBadgePalette(color, tone);
  return (
    <View
      accessibilityRole={tone === 'danger' ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
      style={[styles.notice, { backgroundColor: c.bg }]}
    >
      <View style={{ paddingTop: 2 }}>
        <Icon name={NOTICE_ICON[tone]} tone={c.fg} size={17} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        {title ? (
          <T variant="strong" tone={c.fg}>
            {title}
          </T>
        ) : null}
        {typeof children === 'string' ? <T variant="small">{children}</T> : children}
      </View>
      {onClose && <IconButton icon="x" label={closeLabel} onPress={onClose} />}
    </View>
  );
}

export function Empty({
  icon,
  title,
  sub,
  children,
}: {
  icon: IconName;
  title: string;
  sub?: string;
  children?: ReactNode;
}) {
  const { color } = useTheme();
  const styles = usePrimitiveStyles(color);
  return (
    <View style={styles.empty}>
      <Icon name={icon} size={28} tone="inkMuted" />
      <T variant="h3" style={{ textAlign: 'center' }}>
        {title}
      </T>
      {sub ? (
        <T variant="small" tone="inkMuted" style={{ textAlign: 'center', maxWidth: 420 }}>
          {sub}
        </T>
      ) : null}
      {children ? (
        <Row wrap style={{ justifyContent: 'center', marginTop: 8 }}>
          {children}
        </Row>
      ) : null}
    </View>
  );
}

export function Loading({ label }: { label?: string }) {
  const { color } = useTheme();
  const styles = usePrimitiveStyles(color);
  return (
    <View style={styles.empty}>
      <ActivityIndicator color={color.primary} />
      {label ? (
        <T variant="small" tone="inkMuted">
          {label}
        </T>
      ) : null}
    </View>
  );
}

/** Thanh tiến độ; `value` từ 0 đến 100. */
export function Meter({ value, label, tone }: { value: number; label: string; tone?: 'ok' | 'primary' | 'urgent' }) {
  const { color } = useTheme();
  const pct = Math.max(0, Math.min(100, value));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: pct }}
      style={{ height: 6, borderRadius: 3, backgroundColor: color.sunken, overflow: 'hidden' }}
    >
      <View style={{ width: `${pct}%`, height: 6, borderRadius: 3, backgroundColor: color[tone ?? 'primary'] }} />
    </View>
  );
}

/** Một cặp nhãn – giá trị trong lưới thông số. */
export function Fact({ label, value, style }: { label: string; value: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ gap: 2, minWidth: 0, maxWidth: '100%', flexShrink: 1 }, style]}>
      <T variant="small" tone="inkMuted">
        {label}
      </T>
      <T variant="body" weight={500}>
        {value}
      </T>
    </View>
  );
}

function usePrimitiveStyles(color: ColorPalette) {
  return useMemo(
    () =>
      StyleSheet.create({
        button: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          minWidth: 0,
          flexShrink: 1,
          maxWidth: '100%',
          borderRadius: radius.md,
        },
        iconButton: { width: 34, height: 34, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
        focus: { borderColor: color.primary },
        track: { width: 42, height: 24, borderRadius: 12, padding: 3, backgroundColor: color.lineStrong },
        thumb: { width: 18, height: 18, borderRadius: 9, backgroundColor: color.surface },
        checkRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 5 },
        checkBox: {
          width: 19,
          height: 19,
          borderRadius: 5,
          borderWidth: 1.5,
          borderColor: color.lineStrong,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: color.surface,
        },
        badge: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 4,
          alignSelf: 'flex-start',
          borderRadius: radius.sm,
          paddingHorizontal: 8,
          paddingVertical: 3,
          minWidth: 0,
          flexShrink: 1,
          maxWidth: '100%',
        },
        chip: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          minHeight: 34,
          minWidth: 0,
          flexShrink: 1,
          maxWidth: '100%',
          paddingHorizontal: 12,
          paddingVertical: 6,
          borderRadius: radius.pill,
          borderWidth: 1,
          borderColor: color.line,
          backgroundColor: color.surface,
        },
        tabBar: { flexGrow: 0, flexShrink: 0, maxWidth: '100%', borderBottomWidth: 1, borderBottomColor: color.line },
        tabs: { columnGap: space.lg },
        tab: { paddingVertical: 11, borderBottomWidth: 2, borderBottomColor: 'transparent' },
        segmented: {
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignSelf: 'flex-start',
          maxWidth: '100%',
          minWidth: 0,
          padding: 3,
          gap: 2,
          borderRadius: radius.md,
          backgroundColor: color.sunken,
        },
        segment: {
          minHeight: 34,
          minWidth: 0,
          flexShrink: 1,
          paddingHorizontal: 12,
          paddingVertical: 6,
          borderRadius: 6,
          justifyContent: 'center',
        },
        segmentOn: { backgroundColor: color.surface },
        card: {
          backgroundColor: color.surface,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: color.line,
          minWidth: 0,
          maxWidth: '100%',
          padding: space.xl,
          gap: space.lg,
        },
        notice: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: radius.md, minWidth: 0, maxWidth: '100%' },
        empty: { alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 48, paddingHorizontal: 20 },
      }),
    [color],
  );
}
