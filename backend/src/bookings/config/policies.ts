export const BOOKING_TYPES = ['flight', 'hotel'] as const;
export type BookingType = (typeof BOOKING_TYPES)[number];

export interface BookingPolicy {
  id: string;
  version: string;
  title: string;
  text: string;
}

// Replace the text with the wording from the requirements workbook.
export const BOOKING_POLICIES: Record<BookingType, BookingPolicy[]> = {
  flight: [
    { id: 'fare-rules', version: '1.0', title: 'Fare rules', text: 'Placeholder fare rules text.' },
    { id: 'privacy', version: '1.0', title: 'Privacy', text: 'Placeholder privacy text.' },
  ],
  hotel: [
    { id: 'cancellation', version: '1.0', title: 'Cancellation policy', text: 'Placeholder cancellation text.' },
    { id: 'house-rules', version: '1.0', title: 'House rules', text: 'Placeholder house rules text.' },
  ],
};
