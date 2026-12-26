import { useLanguageStore } from '../store/language.store';
import type { SelectProps } from './Select';
import { useTheme } from './theme';
import { webControlStyle } from './webInput';

export type { SelectOption, SelectProps } from './Select';

export function Select({ label, value, options, onChange, placeholder }: SelectProps) {
  const language = useLanguageStore((s) => s.language);
  const { color } = useTheme();
  const chevron = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='${encodeURIComponent(color.inkSoft)}' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' viewBox='0 0 24 24'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")`;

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
        backgroundImage: chevron,
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'right 11px center',
      }}
    >
      {placeholder !== undefined && !options.some((o) => o.value === value) && (
        <option value={value} style={{ backgroundColor: color.surface, color: color.ink }}>
          {placeholder}
        </option>
      )}
      {options.map((o) => (
        <option key={o.value} value={o.value} style={{ backgroundColor: color.surface, color: color.ink }}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
