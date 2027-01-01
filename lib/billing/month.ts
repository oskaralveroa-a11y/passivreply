/** Calendar month in Europe/Zurich, independent of the server timezone. */

const ZONE = "Europe/Zurich";

function zurichParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    hour: read("hour"),
    minute: read("minute"),
    second: read("second"),
  };
}

/** Instant of 00:00 on the 1st of the Zurich month that contains `now`. */
export function zurichMonthStart(now = new Date()): Date {
  const { year, month } = zurichParts(now);
  const utcGuess = Date.UTC(year, month - 1, 1, 0, 0, 0);
  const shown = zurichParts(new Date(utcGuess));
  const shownAsUtc = Date.UTC(
    shown.year,
    shown.month - 1,
    shown.day,
    shown.hour,
    shown.minute,
    shown.second
  );
  return new Date(utcGuess - (shownAsUtc - utcGuess));
}

export function zurichDayStart(now = new Date()): Date {
  const { year, month, day } = zurichParts(now);
  const utcGuess = Date.UTC(year, month - 1, day, 0, 0, 0);
  const shown = zurichParts(new Date(utcGuess));
  const shownAsUtc = Date.UTC(
    shown.year,
    shown.month - 1,
    shown.day,
    shown.hour,
    shown.minute,
    shown.second
  );
  return new Date(utcGuess - (shownAsUtc - utcGuess));
}
