const TZ = 'Asia/Kolkata';

const dateFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const hourFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

/** YYYY-MM-DD in Asia/Kolkata. */
export function localDate(ts: Date | string | number = new Date()): string {
  return dateFmt.format(new Date(ts));
}

/** Fractional hour of day (e.g. 19.5) in Asia/Kolkata. */
export function localHour(ts: Date | string | number): number {
  const [h, m] = hourFmt.format(new Date(ts)).split(':').map(Number);
  return (h % 24) + m / 60;
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday, for a YYYY-MM-DD date. */
export function weekdayOf(date: string): number {
  return new Date(`${date}T12:00:00Z`).getUTCDay();
}

/** ISO timestamp for a local IST wall-clock time. */
export function istToIso(date: string, hour: number, minute: number): string {
  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  return new Date(`${date}T${hh}:${mm}:00+05:30`).toISOString();
}

export function monthOf(date: string): string {
  return date.slice(0, 7);
}

export function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}
