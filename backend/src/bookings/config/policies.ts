export const BOOKING_TYPES = ['flight', 'hotel'] as const;
export type BookingType = (typeof BOOKING_TYPES)[number];

export interface BookingPolicy {
  id: string;
  version: string;
  title: string;
  text: string;
}

// Flight texts follow the requirements workbook (FLT-04, FLT-08, FLT-09, FLT-19, FLT-26).
// Hotel texts are still placeholders (owned by Patrick).
export const BOOKING_POLICIES: Record<BookingType, BookingPolicy[]> = {
  flight: [
    {
      id: 'cancellation',
      version: '1.0',
      title: 'Cancellation policy',
      text: 'You can cancel a confirmed flight booking any time before departure. Before you confirm, the system shows the refund amount, which depends on how many days remain before departure and the tier the airline set for that flight. Cancellation is not possible after departure.',
    },
    {
      id: 'baggage',
      version: '1.0',
      title: 'Baggage policy',
      text: 'Each passenger gets the free baggage allowance set for their cabin. You can add extra bags during booking, up to the airline\'s maximum per passenger, and each extra bag has its own fee. Each extra bag has the same maximum weight as the cabin\'s free allowance.',
    },
  ],
  hotel: [
    { id: 'cancellation', version: '1.0', title: 'Cancellation policy', text: 'Placeholder cancellation text.' },
    { id: 'house-rules', version: '1.0', title: 'House rules', text: 'Placeholder house rules text.' },
  ],
};
