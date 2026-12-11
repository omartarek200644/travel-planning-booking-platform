export interface CancellationTierRule {
  daysBeforeDeparture: number;
  refundPercent: number;
}

export interface RefundQuote {
  cancellable: boolean;
  daysRemaining: number;
  refundPercent: number;
  refundAmount: number;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// FLT-09: the tier with the highest threshold that does not exceed the days remaining wins.
// If no tier applies, the refund is 0%.
export function refundPercentFor(tiers: CancellationTierRule[], daysRemaining: number): number {
  let best: CancellationTierRule | undefined;
  for (const tier of tiers) {
    if (tier.daysBeforeDeparture <= daysRemaining) {
      if (!best || tier.daysBeforeDeparture > best.daysBeforeDeparture) {
        best = tier;
      }
    }
  }
  return best ? best.refundPercent : 0;
}

// FLT-26: quote shown to the user before they confirm the cancellation.
// Cancelling is blocked once the flight has departed, or when there is no departure time.
export function quoteCancellation(params: {
  tiers: CancellationTierRule[];
  departureAt: Date | null;
  totalPrice: number;
  now: Date;
}): RefundQuote {
  const { tiers, departureAt, totalPrice, now } = params;

  if (!departureAt || departureAt <= now) {
    return { cancellable: false, daysRemaining: 0, refundPercent: 0, refundAmount: 0 };
  }

  const daysRemaining = Math.floor((departureAt.getTime() - now.getTime()) / MS_PER_DAY);
  const refundPercent = refundPercentFor(tiers, daysRemaining);
  const refundAmount = Math.round(totalPrice * refundPercent) / 100;

  return { cancellable: true, daysRemaining, refundPercent, refundAmount };
}
