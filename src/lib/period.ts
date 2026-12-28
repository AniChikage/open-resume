import type { ResumeItem, Translate } from '../types.ts';

const LOCALE_TAGS: Record<string, string> = {
  en: 'en-US',
  zh: 'zh-CN',
  'zh-TW': 'zh-TW',
  ja: 'ja-JP',
  ko: 'ko-KR',
  fr: 'fr-FR',
  ru: 'ru-RU',
};

export const PRESENT_LABELS: Record<string, string> = {
  en: 'Present',
  zh: '至今',
  'zh-TW': '至今',
  ja: '現在',
  ko: '현재',
  fr: 'Présent',
  ru: 'По наст. время',
};

const ONGOING_PERIOD_PATTERN = /(?:^|[\s\-–—~至到,/|（(])(?:present|current|ongoing|now|today|至今|现在|目前|現在|현재|재직(?:\s*중)?|재학(?:\s*중)?|pr[eé]sent|aujourd['’]hui|en\s+cours|настоящее\s+время|по\s+наст(?:\.\s*время|оящее\s+время)?|н\.в\.)(?:$|[\s)）.,/|])/i;

const EXPLICIT_MONTH_PATTERN = /(\d{4})\s*(?:[.\-/年]\s*(\d{1,2})\s*月?)/g;
const YEAR_TOKEN_PATTERN = /(?:19|20)\d{2}/g;

export function getPresentLabel(lang: string): string {
  return PRESENT_LABELS[lang] || PRESENT_LABELS.en;
}

export function getIntlLocale(lang: string): string {
  return LOCALE_TAGS[lang] || 'en-US';
}

export function getLocalizedMonths(lang: string): string[] {
  const locale = getIntlLocale(lang);
  const formatter = new Intl.DateTimeFormat(locale, { month: 'short' });
  return Array.from({ length: 12 }, (_, index) => formatter.format(new Date(2024, index, 1)));
}

export function formatMonthValue(value: string | undefined, lang: string): string {
  if (!value) return '';
  const match = String(value).match(/^(\d{4})-(\d{1,2})$/);
  if (!match) return String(value);
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) return String(value);
  if (lang === 'zh' || lang === 'zh-TW' || lang === 'ja') return `${year}年${month}月`;
  if (lang === 'ko') return `${year}년 ${month}월`;
  const months = getLocalizedMonths(lang);
  return `${months[month - 1]} ${year}`;
}

export function formatYearHeading(year: number, lang: string): string {
  if (lang === 'zh' || lang === 'zh-TW' || lang === 'ja') return `${year} 年`;
  if (lang === 'ko') return `${year}년`;
  return String(year);
}

export function isOngoingPeriodToken(text: string | undefined): boolean {
  return ONGOING_PERIOD_PATTERN.test(String(text ?? '').trim());
}

export function parsePeriodText(period: string | undefined): { startDate: string; endDate: string; current: boolean } {
  const raw = String(period ?? '').trim();
  if (!raw) return { startDate: '', endDate: '', current: false };
  const yearTokens = [...raw.matchAll(YEAR_TOKEN_PATTERN)];
  if (!yearTokens.length) return { startDate: '', endDate: '', current: false };

  const monthMatches = [...raw.matchAll(EXPLICIT_MONTH_PATTERN)];
  const current = isOngoingPeriodToken(raw);
  const validMonths = monthMatches
    .map((match) => ({ year: match[1], month: Number(match[2]) }))
    .filter((entry) => Number.isInteger(entry.month) && entry.month >= 1 && entry.month <= 12);

  if (validMonths.length !== yearTokens.length) {
    return { startDate: '', endDate: '', current: false };
  }
  if (current && validMonths.length !== 1) {
    return { startDate: '', endDate: '', current: false };
  }
  if (!current && validMonths.length > 2) {
    return { startDate: '', endDate: '', current: false };
  }

  const formatEntry = (entry: { year: string; month: number }) => `${entry.year}-${String(entry.month).padStart(2, '0')}`;
  const startDate = formatEntry(validMonths[0]);
  const endDate = current ? '' : (validMonths[1] ? formatEntry(validMonths[1]) : '');
  return { startDate, endDate, current };
}

export function formatPeriod(startDate: string | undefined, endDate: string | undefined, current: boolean | undefined, t: Translate = (message) => message): string {
  if (!startDate && !endDate && !current) return '';
  const fmt = (dateValue: string | undefined) => (dateValue ? String(dateValue).replace('-', '.') : '');
  const start = fmt(startDate);
  const end = current ? t('Present') : fmt(endDate);
  if (start && end) return `${start} – ${end}`;
  return start || end;
}

export function getItemPeriodLabel(item: ResumeItem, t: Translate = (message) => message): string {
  if (item.startDate || item.endDate) return formatPeriod(item.startDate, item.endDate, item.current, t);
  if (item.period) return item.period;
  if (item.current) return t('Present');
  return '';
}
