export interface BookingListRow {
  status: string;
  departureAt: Date | null;
}

export interface GroupedBookings<T> {
  upcoming: T[];
  past: T[];
  cancelled: T[];
}

// FLT-25 grouping rules:
// - CANCELLED goes to cancelled.
// - EXPIRED is hidden (the hold ran out and was never paid).
// - PENDING_PAYMENT, or any booking whose flight has no departure time yet, or whose departure is still ahead, goes to upcoming.
// - Everything else with a departure time in the past goes to past.
export function groupBookings<T extends BookingListRow>(rows: T[], now: Date): GroupedBookings<T> {
  const grouped: GroupedBookings<T> = { upcoming: [], past: [], cancelled: [] };

  for (const row of rows) {
    if (row.status === 'CANCELLED') {
      grouped.cancelled.push(row);
    } else if (row.status === 'EXPIRED') {
      continue;
    } else if (row.status === 'PENDING_PAYMENT' || !row.departureAt || row.departureAt >= now) {
      grouped.upcoming.push(row);
    } else {
      grouped.past.push(row);
    }
  }

  return grouped;
}
