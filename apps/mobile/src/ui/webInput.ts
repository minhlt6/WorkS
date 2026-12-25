import type { CSSProperties } from 'react';
import { fontFor, color, radius } from './theme';

/** Kiểu cho <select> và <input type="date"> gốc của trình duyệt, khớp với Input. */
export function webControlStyle(language: string): CSSProperties {
  const face = fontFor(400, language) as CSSProperties;
  return {
    fontFamily: 'system-ui, sans-serif',
    ...face,
    boxSizing: 'border-box',
    width: '100%',
    minWidth: 0,
    height: 42,
    padding: '0 12px',
    fontSize: 14,
    color: color.ink,
    backgroundColor: color.surface,
    border: `1px solid ${color.lineStrong}`,
    borderRadius: radius.md,
    outlineColor: color.primary,
  };
}
