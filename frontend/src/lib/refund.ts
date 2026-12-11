const LABELS: Record<string, string> = {
  PENDING: 'Refund pending',
  REFUNDED: 'Refunded',
  FAILED: 'Refund failed',
};

export function refundLine(
  amount: number | null | undefined,
  status: string | null | undefined,
): string {
  if (!amount || amount <= 0) {
    return 'No refund';
  }

  if (!status) {
    return 'Status not recorded';
  }

  const label = LABELS[status] ?? status;

  return `${amount.toFixed(2)} EGP · ${label}`;
}