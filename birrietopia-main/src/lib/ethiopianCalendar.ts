// Ethiopian Calendar Conversion Utility
// The Ethiopian calendar is ~7-8 years behind the Gregorian calendar
// It has 13 months: 12 months of 30 days + 1 month (Pagume) of 5 or 6 days

const ethMonths = [
  'መስከረም', 'ጥቅምት', 'ኅዳር', 'ታኅሣሥ', 'ጥር', 'የካቲት',
  'መጋቢት', 'ሚያዝያ', 'ግንቦት', 'ሰኔ', 'ሐምሌ', 'ነሐሴ', 'ጳጉሜ'
];

const ethMonthsEn = [
  'Meskerem', 'Tikimt', 'Hidar', 'Tahsas', 'Tir', 'Yekatit',
  'Megabit', 'Miazia', 'Ginbot', 'Sene', 'Hamle', 'Nehase', 'Pagume'
];

function isGregorianLeap(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function isEthiopianLeap(year: number): boolean {
  return (year + 1) % 4 === 0;
}

export interface EthiopianDate {
  year: number;
  month: number; // 1-13
  day: number;
}

export function gregorianToEthiopian(gDate: Date): EthiopianDate {
  const gy = gDate.getFullYear();
  const gm = gDate.getMonth() + 1; // 1-12
  const gd = gDate.getDate();

  // Calculate Julian Day Number
  const jdn = gregorianToJDN(gy, gm, gd);

  // Ethiopian epoch in JDN (August 29, 8 CE Gregorian = Meskerem 1, 1 Ethiopian)
  const ethEpoch = 1724221;

  const r = (jdn - ethEpoch) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);

  const ethYear = 4 * Math.floor((jdn - ethEpoch) / 1461) +
    Math.floor(r / 365) - Math.floor(r / 1460);
  const ethMonth = Math.floor(n / 30) + 1;
  const ethDay = (n % 30) + 1;

  return { year: ethYear, month: ethMonth, day: ethDay };
}

function gregorianToJDN(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return day + Math.floor((153 * m + 2) / 5) + 365 * y +
    Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
}

export function formatEthiopianDate(gDate: Date, lang: 'en' | 'am' = 'am'): string {
  const eth = gregorianToEthiopian(gDate);
  const monthName = lang === 'am' ? ethMonths[eth.month - 1] : ethMonthsEn[eth.month - 1];
  return `${monthName} ${eth.day}, ${eth.year}`;
}

export function formatEthiopianShort(gDate: Date, lang: 'en' | 'am' = 'am'): string {
  const eth = gregorianToEthiopian(gDate);
  const monthName = lang === 'am' ? ethMonths[eth.month - 1] : ethMonthsEn[eth.month - 1];
  return `${monthName} ${eth.day}`;
}

export function getEthiopianMonthName(month: number, lang: 'en' | 'am' = 'am'): string {
  return lang === 'am' ? ethMonths[month - 1] : ethMonthsEn[month - 1];
}

export { ethMonths, ethMonthsEn };
