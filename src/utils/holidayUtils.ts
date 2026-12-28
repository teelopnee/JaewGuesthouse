/**
 * holidayUtils.ts
 * Thai official public holidays database (supporting 2025-2028 and annual recurring holidays)
 */

export interface HolidayInfo {
  date: string; // "YYYY-MM-DD"
  name: string; // Thai holiday name
}

// Annual fixed-date Thai public holidays (applies to all years)
const ANNUAL_FIXED_HOLIDAYS_MAP: Record<string, string> = {
  '01-01': 'วันขึ้นปีใหม่',
  '04-06': 'วันจักรี',
  '04-13': 'วันสงกรานต์',
  '04-14': 'วันสงกรานต์',
  '04-15': 'วันสงกรานต์',
  '05-01': 'วันแรงงานแห่งชาติ',
  '05-04': 'วันฉัตรมงคล',
  '06-03': 'วันเฉลิมพระชนมพรรษา พระบรมราชินี',
  '07-28': 'วันเฉลิมพระชนมพรรษา ร.10',
  '08-12': 'วันแม่แห่งชาติ',
  '10-13': 'วันนวมินทรมหาราช (วันคล้ายวันสวรรคต ร.9)',
  '10-23': 'วันปิยมหาราช',
  '12-05': 'วันพ่อแห่งชาติ (วันชาติ)',
  '12-10': 'วันรัฐธรรมนูญ',
  '12-31': 'วันสิ้นปี',
};

// Year-specific Buddhist lunar holidays, substitute holidays, and special government holidays
const YEAR_SPECIFIC_HOLIDAYS_MAP: Record<string, string> = {
  // 2025
  '2025-01-01': 'วันขึ้นปีใหม่',
  '2025-01-02': 'วันหยุดชดเชยวันสิ้นปี/วันขึ้นปีใหม่',
  '2025-02-12': 'วันมาฆบูชา',
  '2025-04-06': 'วันจักรี',
  '2025-04-07': 'วันชดเชยวันจักรี',
  '2025-04-13': 'วันสงกรานต์',
  '2025-04-14': 'วันสงกรานต์',
  '2025-04-15': 'วันสงกรานต์',
  '2025-04-16': 'วันชดเชยวันสงกรานต์',
  '2025-05-01': 'วันแรงงานแห่งชาติ',
  '2025-05-04': 'วันฉัตรมงคล',
  '2025-05-05': 'วันชดเชยวันฉัตรมงคล',
  '2025-05-11': 'วันวิสาขบูชา',
  '2025-05-12': 'วันชดเชยวันวิสาขบูชา',
  '2025-06-03': 'วันเฉลิมพระชนมพรรษา พระบรมราชินี',
  '2025-07-10': 'วันอาสาฬหบูชา',
  '2025-07-11': 'วันเข้าพรรษา',
  '2025-07-28': 'วันเฉลิมพระชนมพรรษา ร.10',
  '2025-08-12': 'วันแม่แห่งชาติ',
  '2025-10-13': 'วันนวมินทรมหาราช (วันคล้ายวันสวรรคต ร.9)',
  '2025-10-23': 'วันปิยมหาราช',
  '2025-12-05': 'วันพ่อแห่งชาติ',
  '2025-12-10': 'วันรัฐธรรมนูญ',
  '2025-12-31': 'วันสิ้นปี',

  // 2026
  '2026-01-01': 'วันขึ้นปีใหม่',
  '2026-01-02': 'วันหยุดพิเศษเทศกาลปีใหม่',
  '2026-03-03': 'วันมาฆบูชา',
  '2026-04-06': 'วันจักรี',
  '2026-04-07': 'วันชดเชยวันจักรี',
  '2026-04-13': 'วันสงกรานต์',
  '2026-04-14': 'วันสงกรานต์',
  '2026-04-15': 'วันสงกรานต์',
  '2026-05-01': 'วันแรงงานแห่งชาติ',
  '2026-05-04': 'วันฉัตรมงคล',
  '2026-05-05': 'วันชดเชยวันฉัตรมงคล',
  '2026-05-31': 'วันวิสาขบูชา',
  '2026-06-01': 'วันชดเชยวันวิสาขบูชา',
  '2026-06-03': 'วันเฉลิมพระชนมพรรษา พระบรมราชินี',
  '2026-06-29': 'วันอาสาฬหบูชา',
  '2026-06-30': 'วันเข้าพรรษา',
  '2026-07-28': 'วันเฉลิมพระชนมพรรษา ร.10',
  '2026-08-12': 'วันแม่แห่งชาติ',
  '2026-10-13': 'วันนวมินทรมหาราช (วันคล้ายวันสวรรคต ร.9)',
  '2026-10-23': 'วันปิยมหาราช',
  '2026-12-05': 'วันพ่อแห่งชาติ',
  '2026-12-07': 'วันชดเชยวันพ่อแห่งชาติ',
  '2026-12-10': 'วันรัฐธรรมนูญ',
  '2026-12-31': 'วันสิ้นปี',

  // 2027
  '2027-01-01': 'วันขึ้นปีใหม่',
  '2027-02-21': 'วันมาฆบูชา',
  '2027-02-22': 'วันชดเชยวันมาฆบูชา',
  '2027-04-06': 'วันจักรี',
  '2027-04-13': 'วันสงกรานต์',
  '2027-04-14': 'วันสงกรานต์',
  '2027-04-15': 'วันสงกรานต์',
  '2027-05-01': 'วันแรงงานแห่งชาติ',
  '2027-05-03': 'วันชดเชยวันแรงงานแห่งชาติ',
  '2027-05-04': 'วันฉัตรมงคล',
  '2027-05-20': 'วันวิสาขบูชา',
  '2027-06-03': 'วันเฉลิมพระชนมพรรษา พระบรมราชินี',
  '2027-07-19': 'วันอาสาฬหบูชา',
  '2027-07-20': 'วันเข้าพรรษา',
  '2027-07-28': 'วันเฉลิมพระชนมพรรษา ร.10',
  '2027-08-12': 'วันแม่แห่งชาติ',
  '2027-10-13': 'วันนวมินทรมหาราช (วันคล้ายวันสวรรคต ร.9)',
  '2027-10-23': 'วันปิยมหาราช',
  '2027-10-25': 'วันชดเชยวันปิยมหาราช',
  '2027-12-05': 'วันพ่อแห่งชาติ',
  '2027-12-06': 'วันชดเชยวันพ่อแห่งชาติ',
  '2027-12-10': 'วันรัฐธรรมนูญ',
  '2027-12-31': 'วันสิ้นปี',

  // 2028 (พ.ศ. 2571) - Buddhist days from the Thai lunar calendar; substitute days follow the
  // usual rule (weekend holiday -> next working day). Check against the Cabinet's official
  // announcement when it is published and add any special holidays it declares.
  '2028-01-01': 'วันขึ้นปีใหม่',
  '2028-01-03': 'วันชดเชยวันขึ้นปีใหม่',
  '2028-02-10': 'วันมาฆบูชา',
  '2028-04-06': 'วันจักรี',
  '2028-04-13': 'วันสงกรานต์',
  '2028-04-14': 'วันสงกรานต์',
  '2028-04-15': 'วันสงกรานต์',
  '2028-04-17': 'วันชดเชยวันสงกรานต์',
  '2028-05-01': 'วันแรงงานแห่งชาติ',
  '2028-05-04': 'วันฉัตรมงคล',
  '2028-05-08': 'วันวิสาขบูชา',
  '2028-06-03': 'วันเฉลิมพระชนมพรรษา พระบรมราชินี',
  '2028-06-05': 'วันชดเชยวันเฉลิมพระชนมพรรษา พระบรมราชินี',
  '2028-07-06': 'วันอาสาฬหบูชา',
  '2028-07-07': 'วันเข้าพรรษา',
  '2028-07-28': 'วันเฉลิมพระชนมพรรษา ร.10',
  '2028-08-12': 'วันแม่แห่งชาติ',
  '2028-08-14': 'วันชดเชยวันแม่แห่งชาติ',
  '2028-10-13': 'วันนวมินทรมหาราช (วันคล้ายวันสวรรคต ร.9)',
  '2028-10-23': 'วันปิยมหาราช',
  '2028-12-05': 'วันพ่อแห่งชาติ',
  '2028-12-10': 'วันรัฐธรรมนูญ',
  '2028-12-11': 'วันชดเชยวันรัฐธรรมนูญ',
  '2028-12-31': 'วันสิ้นปี',
  '2029-01-02': 'วันชดเชยวันสิ้นปี',
};

/**
 * Check if a date string ("YYYY-MM-DD") is a Thai public holiday
 */
export function getThaiHolidayName(dateStr: string): string | null {
  if (!dateStr) return null;
  // 1. Check exact date in year-specific table
  if (YEAR_SPECIFIC_HOLIDAYS_MAP[dateStr]) {
    return YEAR_SPECIFIC_HOLIDAYS_MAP[dateStr];
  }

  // 2. Check recurring MM-DD
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const mmdd = `${parts[1]}-${parts[2]}`;
    if (ANNUAL_FIXED_HOLIDAYS_MAP[mmdd]) {
      return ANNUAL_FIXED_HOLIDAYS_MAP[mmdd];
    }
  }

  return null;
}

/**
 * Check if a date string is Saturday, Sunday, or a Thai public holiday
 */
export function isHolidayOrWeekend(dateStr: string): { isSpecial: boolean; name?: string; isHoliday: boolean } {
  const holidayName = getThaiHolidayName(dateStr);
  if (holidayName) {
    return { isSpecial: true, name: holidayName, isHoliday: true };
  }

  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    if (dateObj.getDay() === 6) {
      return { isSpecial: true, name: 'วันเสาร์', isHoliday: false };
    }
    if (dateObj.getDay() === 0) {
      return { isSpecial: true, name: 'วันอาทิตย์ (วันหยุด)', isHoliday: false };
    }
  } catch {
    // fallback
  }

  return { isSpecial: false, isHoliday: false };
}

/**
 * The next public holidays after `fromDate` (not including it), nearest first. Each name appears
 * once, on its first day (Songkran = 13 Apr), and substitute days are left out.
 */
export function getUpcomingHolidays(fromDate: string, limit: number): HolidayInfo[] {
  const found: HolidayInfo[] = [];
  const [y, m, d] = fromDate.split('-').map(Number);
  const pad = (n: number) => String(n).padStart(2, '0');
  for (let i = 1; i <= 366 && found.length < limit; i++) {
    const day = new Date(y, m - 1, d + i);
    const date = `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
    const name = getThaiHolidayName(date)?.replace(/\s*\(.*\)$/, '');
    if (!name || name.includes('ชดเชย') || found.some((h) => h.name === name)) continue;
    found.push({ date, name });
  }
  return found;
}
