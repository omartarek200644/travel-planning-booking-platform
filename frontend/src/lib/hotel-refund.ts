export type HotelCancellationTier = {
  daysBeforeCheckIn: number;
  refundPercentage: number;
};

export type HotelRefundEstimate = {
  cancellable: boolean;
  daysRemaining: number;
  refundPercent: number;
  refundAmount: number;
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Mirrors the backend rule: the tier with the largest threshold that the days
// remaining reach wins. If no tier applies, the refund is 0%.
// The backend's answer after cancelling is the final amount.
export function estimateHotelRefund(input: {
  checkInDate: string;
  totalPrice: number;
  tiers?: HotelCancellationTier[];
  now?: Date;
}): HotelRefundEstimate {
  const now = input.now ?? new Date();
  const checkIn = new Date(input.checkInDate);

  if (Number.isNaN(checkIn.getTime()) || checkIn <= now) {
    return { cancellable: false, daysRemaining: 0, refundPercent: 0, refundAmount: 0 };
  }

  const daysRemaining = Math.floor((checkIn.getTime() - now.getTime()) / MS_PER_DAY);

  let refundPercent = 0;
  let bestThreshold = -1;

  for (const tier of input.tiers ?? []) {
    if (tier.daysBeforeCheckIn <= daysRemaining && tier.daysBeforeCheckIn > bestThreshold) {
      bestThreshold = tier.daysBeforeCheckIn;
      refundPercent = tier.refundPercentage;
    }
  }

  const refundAmount = Math.round(input.totalPrice * refundPercent) / 100;

  return { cancellable: true, daysRemaining, refundPercent, refundAmount };
}