import { format } from 'date-fns';
import { enUS } from 'date-fns/locale';
import type { Language } from '@/lib/translations';

export function getLocaleCode(language: Language): string {
  return language === 'am' ? 'am-ET' : 'en-US';
}

export function getDateFnsLocale(language: Language) {
  return enUS;
}

function formatWithIntl(date: Date, language: Language, pattern: string): string {
  const locale = getLocaleCode(language);

  switch (pattern) {
    case 'LLL':
      return new Intl.DateTimeFormat(locale, { month: 'short' }).format(date);
    case 'LLLL yyyy':
      return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(date);
    case 'EEEE, dd LLLL yyyy':
      return new Intl.DateTimeFormat(locale, { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }).format(date);
    case 'HH:mm':
      return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hour12: false }).format(date);
    case 'dd MMM yyyy':
    default:
      return new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
  }
}

export function formatGregorianDate(
  date: Date,
  language: Language,
  pattern = 'dd MMM yyyy',
): string {
  if (language === 'am') {
    return formatWithIntl(date, language, pattern);
  }
  return format(date, pattern, { locale: getDateFnsLocale(language) });
}

export function formatGregorianDateTime(
  date: Date,
  language: Language,
  pattern = 'dd MMM yyyy HH:mm',
): string {
  if (language === 'am') {
    if (pattern === 'HH:mm') {
      return formatWithIntl(date, language, pattern);
    }
    return `${formatWithIntl(date, language, 'dd MMM yyyy')} ${formatWithIntl(date, language, 'HH:mm')}`;
  }
  return format(date, pattern, { locale: getDateFnsLocale(language) });
}
