import { useLanguageStore } from '../store/language.store';
import type { DateFieldProps } from './DateField';
import { webControlStyle } from './webInput';

export function DateField({ label, value, onChange }: DateFieldProps) {
  const language = useLanguageStore((s) => s.language);
  return (
    <input
      type="date"
      aria-label={label}
      value={/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : ''}
      onChange={(e) => onChange(e.target.value)}
      style={webControlStyle(language)}
    />
  );
}
