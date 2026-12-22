/** Dates as yyyymmdd numbers and times as minutes of the day, shared by the engine and the tower's content. */
export const DAY = 1440;

/** A date as yyyymmdd. */
export type DateCode = number;
export const dateCode = (y: number, m: number, d: number): DateCode => y * 10000 + m * 100 + d;
export const dateParts = (code: DateCode) => ({ y: Math.floor(code / 10000), m: Math.floor(code / 100) % 100, d: code % 100 });
export const isLeap = (y: number) => y % 400 === 0 || (y % 4 === 0 && y % 100 !== 0);
export const daysInMonth = (y: number, m: number) => (m === 2 ? (isLeap(y) ? 29 : 28) : [4, 6, 9, 11].includes(m) ? 30 : 31);
export function isDate(code: number): boolean {
  if (!Number.isInteger(code)) return false;
  const { y, m, d } = dateParts(code);
  return y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}
export function addDays(code: DateCode, delta: number): DateCode {
  let { y, m, d } = dateParts(code);
  for (let i = 0; i < Math.abs(delta); i++) {
    d += delta >= 0 ? 1 : -1;
    if (d > daysInMonth(y, m)) {
      d = 1;
      if (++m > 12) {
        m = 1;
        y++;
      }
    } else if (d < 1) {
      if (--m < 1) {
        m = 12;
        y--;
      }
      d = daysInMonth(y, m);
    }
  }
  return dateCode(y, m, d);
}
/** Monday = 0 … Sunday = 6 (1 January 2000 was a Saturday). */
export function weekday(code: DateCode): number {
  const { y, m, d } = dateParts(code);
  let days = d - 1;
  for (let year = 2000; year < y; year++) days += isLeap(year) ? 366 : 365;
  for (let month = 1; month < m; month++) days += daysInMonth(y, month);
  return (5 + days) % 7;
}

/** "07:45", and the next day marked when it is past midnight. */
export function clock(total: number): string {
  const minute = ((total % DAY) + DAY) % DAY;
  return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}
export const nextDay = (total: number) => total >= DAY;

export const partOfDay = (minutes: number) => {
  const hour = Math.floor((minutes % DAY) / 60);
  return hour >= 5 && hour <= 11 ? "morning" : hour >= 12 && hour <= 17 ? "afternoon" : hour >= 18 && hour <= 22 ? "evening" : "night";
};

