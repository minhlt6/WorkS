import { Input } from './primitives';

export interface DateFieldProps {
  label: string;
  value: string;
  onChange: (iso: string) => void;
}

export function DateField({ label, value, onChange }: DateFieldProps) {
  return (
    <Input
      accessibilityLabel={label}
      value={value}
      onChangeText={onChange}
      placeholder="YYYY-MM-DD"
      keyboardType="numbers-and-punctuation"
      maxLength={10}
    />
  );
}
