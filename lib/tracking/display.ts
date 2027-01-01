/** Show a dash when click tracking cannot have recorded anything. */
export function formatClickMetric(
  value: number | null | undefined,
  available: boolean
): string {
  if (!available || value == null) return "nicht verfügbar";
  return String(value);
}

export function formatCtrMetric(
  ctr: number | null | undefined,
  available: boolean
): string {
  if (!available || ctr == null) return "nicht verfügbar";
  return `${ctr} %`;
}
