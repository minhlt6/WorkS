import { type AppLanguage, SUPPORTED_LANGUAGES } from '@crewlink/maritime-constants';

/** Bỏ ký hiệu trang trí đầu/cuối trong nhãn từ điển (✓, ↻...). */
export const clean = (text: string) => text.replace(/[✓✕↻⚡⚓→←]/g, '').trim();

const TONES = {
  neutral: 'bg-sunken text-ink-soft',
  ok: 'bg-ok-bg text-ok',
  sand: 'bg-sand-bg text-sand',
  danger: 'bg-danger-bg text-danger',
  urgent: 'bg-urgent-bg text-urgent',
  primary: 'bg-shoal text-primary',
} as const;

export function Badge({
  tone,
  children,
  testId,
}: {
  tone: keyof typeof TONES;
  children: React.ReactNode;
  testId?: string;
}) {
  return (
    <span data-testid={testId} className={`badge ${TONES[tone]}`}>
      {children}
    </span>
  );
}

export function LanguagePicker({
  language,
  onSelect,
  label,
  testIdPrefix,
}: {
  language: AppLanguage;
  onSelect: (language: AppLanguage) => void;
  label: string;
  testIdPrefix: string;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-lg bg-sunken p-1">
      {SUPPORTED_LANGUAGES.map((option) => (
        <button
          key={option.code}
          type="button"
          title={option.nativeName}
          aria-label={option.nativeName}
          aria-pressed={option.code === language}
          data-testid={`${testIdPrefix}-${option.code}`}
          onClick={() => onSelect(option.code)}
          className={`h-7 min-w-8 rounded-md px-2 text-xs font-semibold transition-colors ${
            option.code === language ? 'bg-white text-primary shadow-sm' : 'text-ink-soft hover:text-ink'
          }`}
        >
          {option.shortLabel}
        </button>
      ))}
    </div>
  );
}
