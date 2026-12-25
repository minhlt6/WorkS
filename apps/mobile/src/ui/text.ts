/** Ký hiệu trang trí (emoji, mũi tên, dấu tích) trong từ điển; giao diện dùng icon riêng thay cho chúng. */
const DECORATION = /(?:[\u{1F000}-\u{1FAFF}\u2190-\u21FF\u2300-\u23FF\u2500-\u27BF\u2B00-\u2BFF]|\uFE0F|\u200D)/gu;

export function clean(text: string): string {
  return text
    .replace(DECORATION, '')
    .replace(/\s*\(TopCV\)| ?TopCV/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^\s*[+•]\s*/, '')
    .trim();
}

const ACRONYMS = /\b(stcw|mlc|psc|sire|ism|atvsld)\b/gi;

/** Tiêu đề mục CV in hoa trong từ điển (dành cho bản in) đổi về dạng câu để dùng trong form. */
export function sentenceCase(text: string): string {
  const lower = text.toLocaleLowerCase('vi');
  return (lower.charAt(0).toLocaleUpperCase('vi') + lower.slice(1)).replace(ACRONYMS, (m) => m.toUpperCase());
}
