/**
 * PII masking helpers for CrewLink VN (Nghị định 13/2023/NĐ-CP & MLC 2006 compliance).
 * Masks sensitive identity numbers, phone numbers, and email addresses in list/preview contexts.
 */

export function maskDocumentNumber(
  raw: string | null | undefined,
  visibleTail = 4,
): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;

  const tailLen = Math.max(0, Math.min(visibleTail, Math.max(1, trimmed.length - 2)));
  const tail = tailLen > 0 ? trimmed.slice(-tailLen) : '';
  const prefixMatch = trimmed.match(/^([A-Za-z]{2,4})[-/]/);
  if (prefixMatch && trimmed.length > prefixMatch[0].length + tailLen) {
    return `${prefixMatch[1]!.toUpperCase()}-••••-${tail}`;
  }

  const hiddenLen = Math.max(4, trimmed.length - tailLen);
  return `${'•'.repeat(Math.min(hiddenLen, 8))}${tail}`;
}

export function maskPhone(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;

  if (trimmed.length <= 4) {
    return '••••';
  }
  if (trimmed.length <= 7) {
    return `${trimmed.slice(0, 2)} ••• ${trimmed.slice(-2)}`;
  }
  return `${trimmed.slice(0, 4)} ••• ${trimmed.slice(-3)}`;
}

export function maskEmail(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;

  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 0) {
    return maskDocumentNumber(trimmed, 3);
  }

  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx + 1);
  if (!domain) {
    return maskDocumentNumber(trimmed, 3);
  }

  const maskedLocal =
    local.length <= 2
      ? `${local[0] ?? '*'}•••`
      : `${local.slice(0, 2)}•••${local.slice(-1)}`;

  return `${maskedLocal}@${domain}`;
}
