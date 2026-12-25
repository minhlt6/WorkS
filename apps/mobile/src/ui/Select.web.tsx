import { useLanguageStore } from '../store/language.store';
import type { SelectProps } from './Select';
import { webControlStyle } from './webInput';

export type { SelectOption, SelectProps } from './Select';

const CHEVRON =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%2343566A' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' viewBox='0 0 24 24'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")";

export function Select({ label, value, options, onChange, placeholder }: SelectProps) {
  const language = useLanguageStore((s) => s.language);
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      style={{
        ...webControlStyle(language),
        appearance: 'none',
        cursor: 'pointer',
        paddingRight: 34,
        textOverflow: 'ellipsis',
        backgroundImage: CHEVRON,
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'right 11px center',
      }}
    >
      {placeholder !== undefined && !options.some((o) => o.value === value) && (
        <option value={value}>{placeholder}</option>
      )}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
