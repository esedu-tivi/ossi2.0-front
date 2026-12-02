// Helpers for logging worktime in the browser's own time.

const pad = (n: number) => String(n).padStart(2, '0');

/** "YYYY-MM-DD" of a date, for a date input. */
export const dateInputValue = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** "HH:mm" of a date, for a time input. */
export const timeInputValue = (date: Date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

/** Midnight at the start of the day. */
export const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** Midnight at the start of the week (Monday). */
export const startOfWeek = (date: Date) => {
  const day = startOfDay(date);
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  return day;
};

export const addDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

/** 90 → "1 h 30 min", 45 → "45 min", 120 → "2 h". */
export const formatMinutes = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
};
