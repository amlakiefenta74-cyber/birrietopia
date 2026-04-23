import type { CalendarType } from '@/context/AppContext';
import { formatEthiopianDate } from '@/lib/ethiopianCalendar';
import { formatGregorianDate } from '@/lib/i18n';
import type { Language } from '@/lib/translations';

export function resolveCalendarType(
  calendarType: CalendarType,
  language: Language,
): Exclude<CalendarType, 'auto'> {
  if (calendarType === 'auto') {
    return language === 'am' ? 'ethiopian' : 'gregorian';
  }

  return calendarType;
}

export function formatAppDate(
  date: Date,
  language: Language,
  calendarType: CalendarType,
): string {
  return resolveCalendarType(calendarType, language) === 'ethiopian'
    ? formatEthiopianDate(date, language)
    : formatGregorianDate(date, language);
}
