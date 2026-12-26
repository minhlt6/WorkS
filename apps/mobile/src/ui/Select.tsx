import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Dialog } from './Dialog';
import { getInputBase, Icon, T, Tap } from './primitives';
import { radius, useTheme } from './theme';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps {
  label: string;
  value: string;
  options: readonly SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
}

export function Select({ label, value, options, onChange, placeholder }: SelectProps) {
  const [open, setOpen] = useState(false);
  const { color } = useTheme();
  const current = options.find((o) => o.value === value);
  return (
    <>
      <Tap
        accessibilityLabel={label}
        onPress={() => setOpen(true)}
        style={[
          getInputBase(color),
          {
            width: '100%',
            minWidth: 0,
            maxWidth: '100%',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
          },
        ]}
      >
        <T style={{ flex: 1, minWidth: 0 }} tone={current ? 'ink' : 'inkMuted'} numberOfLines={1}>
          {current?.label ?? placeholder ?? ''}
        </T>
        <Icon name="chevron-down" />
      </Tap>
      <Dialog visible={open} title={label} onClose={() => setOpen(false)} padded={false} width={440}>
        <ScrollView>
          <View style={{ padding: 8 }}>
            {options.map((o) => (
              <Tap
                key={o.value}
                onPress={() => {
                  onChange(o.value);
                  setOpen(false);
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  minHeight: 46,
                  paddingHorizontal: 14,
                  borderRadius: radius.md,
                  backgroundColor: o.value === value ? color.shoal : undefined,
                }}
              >
                <T style={{ flex: 1 }}>{o.label}</T>
                {o.value === value && <Icon name="check" tone="primary" />}
              </Tap>
            ))}
          </View>
        </ScrollView>
      </Dialog>
    </>
  );
}
