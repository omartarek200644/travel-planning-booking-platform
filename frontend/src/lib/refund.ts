const LABELS: Record<string, string> = {
  PENDING: 'Refund pending',
  REFUNDED: 'Refunded',
  FAILED: 'Refund failed',
};

export function refundLine(
  amount: number | null | undefined,
  status: string | null | undefined,
): string {
  const value = amount ?? 0;
  if (value <= 0) return 'No refund';
  const label = status ? (LABELS[status] ?? status) : 'Status not recorded';
  return `${value.toFixed(2)} USD · ${label}`;
}