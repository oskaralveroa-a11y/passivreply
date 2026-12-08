/** Bases match the historical worker schedule. Jitter avoids a thundering herd. */
const BACKOFF_BASE_MS = [5 * 60 * 1000, 15 * 60 * 1000, 45 * 60 * 1000];

export function backoffDelayMs(
  attemptsMade: number,
  random: () => number = Math.random
): number {
  const index = Math.min(Math.max(attemptsMade, 1) - 1, BACKOFF_BASE_MS.length - 1);
  const base = BACKOFF_BASE_MS[index];
  const jitter = Math.floor(random() * base * 0.2);
  return base + jitter;
}

export function isTransientHttpStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

export function isPermanentHttpStatus(status: number): boolean {
  return status >= 400 && status < 500 && status !== 429;
}
