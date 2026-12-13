'use client';

import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { useConfirm } from '@/components/confirm-dialog';
import { RouteGuard } from '@/lib/route-guards';
import { colors, font, space } from '@/lib/theme';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Notice,
  PageHeader,
  StatCard,
  Tone,
  inputStyle,
  tableStyles,
} from '@/components/ui';
import AirlineSettingsPanel from './AirlineSettingsPanel';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

const PAGE_SIZE = 10;

type Airline = {
  _id: string;
  name: string;
  code: string;
  logoUrl?: string;
  pricePerExtraBag?: number;
  maxExtraBagsPerPassenger?: number;
  cancellationTiers?: {
    daysBeforeDeparture: number;
    refundPercentage: number;
  }[];
};

type Airport = {
  _id: string;
  name: string;
  iataCode: string;
  city: string;
  country: string;
  timeZone: string;
};

// Cabins have no _id in the database, so cabinClass is the identifier.
type Cabin = {
  cabinClass: string;
  capacity: number;
  available: number;
  price: number;
  freeBaggageAllowance: number;
  maxBaggageWeightKg: number;
};

type Flight = {
  _id: string;
  flightNumber: string;
  airlineId: Airline | string;
  departureAirportId: Airport | string;
  arrivalAirportId: Airport | string;
  departureTime: string;
  arrivalTime: string;
  status: string;
  cabins: Cabin[];
  extraBagPrice: number;
  maxExtraBagsPerPassenger: number;
  cancellationTiers?: {
    daysBeforeDeparture: number;
    refundPercent: number;
  }[];
};

type Booking = {
  _id: string;
  reference?: string;
  status: string;
  cabinClass: string;
  seats: number;
  totalPrice: number;
  passengers?: {
    fullName: string;
    passportNumber: string;
    dateOfBirth?: string;
  }[];
};

type PanelTab = 'schedule' | 'cabins' | 'passengers';

type Feedback = { text: string; tone: Tone } | null;

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: 'include',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.message ||
        (response.status === 401
          ? 'Please sign in again.'
          : 'Request failed.'),
    );
  }

  return data as T;
}

function getAirportName(value: Airport | string | null | undefined) {
  if (!value) return '-';
  if (typeof value === 'string') return value;
  return `${value.iataCode} - ${value.city}`;
}

function airportTimeZone(value: Airport | string) {
  return typeof value === 'string' ? undefined : value.timeZone;
}

function formatDate(value?: string) {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString();
}

// Converts a stored UTC time into airport-local time for datetime-local inputs.
function toAirportLocalInput(iso: string, timeZone?: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  if (!timeZone) return date.toISOString().slice(0, 16);

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const pick = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? '00';

  return `${pick('year')}-${pick('month')}-${pick('day')}T${pick('hour')}:${pick('minute')}`;
}

function seatSummary(flight: Flight) {
  const cabins = flight.cabins ?? [];
  const free = cabins.reduce((sum, cabin) => sum + (cabin.available ?? 0), 0);
  const total = cabins.reduce((sum, cabin) => sum + (cabin.capacity ?? 0), 0);
  return `${free} / ${total}`;
}

function statusTone(status: string): Tone {
  if (status === 'Scheduled') return 'success';
  if (status === 'Cancelled') return 'danger';
  return 'neutral';
}

function DashboardContent() {
  const { user, loading: authLoading } = useAuth();

  const { confirm, dialog } = useConfirm();
  const [airline, setAirline] = useState<Airline | null>(null);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [airports, setAirports] = useState<Airport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState<Feedback>(null);

  // Flight list
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);

  // Create flight
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creatingFlight, setCreatingFlight] = useState(false);
  const [flightForm, setFlightForm] = useState({
    flightNumber: '',
    departureAirportId: '',
    arrivalAirportId: '',
    departureTime: '',
    arrivalTime: '',
  });

  // Flight panel
  const [selectedFlightId, setSelectedFlightId] = useState('');
  const [tab, setTab] = useState<PanelTab>('schedule');

  // Schedule tab
  const [savingFlight, setSavingFlight] = useState(false);
  const [editFlightForm, setEditFlightForm] = useState({
    departureTime: '',
    arrivalTime: '',
  });

  // Cabins tab
  const [showCabinForm, setShowCabinForm] = useState(false);
  const [savingCabin, setSavingCabin] = useState(false);
  // Holds the class name of the cabin being edited (e.g. "Economy"), or '' when none.
  const [editingCabinClass, setEditingCabinClass] = useState('');
  const [cabinForm, setCabinForm] = useState({
    cabinClass: 'Economy',
    capacity: 100,
    price: 300,
    freeBaggageAllowance: 1,
    maxBaggageWeightKg: 23,
  });
  const [editCabinForm, setEditCabinForm] = useState({
    capacity: 100,
    price: 300,
  });

  // Passengers tab
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingsError, setBookingsError] = useState('');

  useEffect(() => {
    if (authLoading) return;

    if (!user?.assignedAirlineId) {
      setError('No airline is assigned to this moderator account.');
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function loadDashboard() {
      try {
        setLoading(true);
        setError('');

        const [airlineData, flightData, airportData] = await Promise.all([
          apiRequest<Airline>(`/airlines/${user!.assignedAirlineId}`),
          apiRequest<Flight[]>('/flights/airline/my-flights'),
          apiRequest<Airport[]>('/airports'),
        ]);

        if (cancelled) return;

        setAirline(airlineData);
        setFlights(flightData);
        setAirports(airportData);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Could not load dashboard.',
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadDashboard();

    return () => {
      cancelled = true;
    };
  }, [authLoading, user]);

  async function reloadFlights() {
    const data = await apiRequest<Flight[]>('/flights/airline/my-flights');
    setFlights(data);
  }

  function showSuccess(text: string) {
    setFeedback({ text, tone: 'success' });
  }

  function showError(err: unknown, fallback: string) {
    setFeedback({
      text: err instanceof Error ? err.message : fallback,
      tone: 'danger',
    });
  }

  const visibleFlights = useMemo(() => {
    const term = search.trim().toLowerCase();

    return flights.filter((flight) => {
      const matchesStatus =
        statusFilter === 'All' || flight.status === statusFilter;
      const matchesSearch =
        !term || (flight.flightNumber ?? '').toLowerCase().includes(term);

      return matchesStatus && matchesSearch;
    });
  }, [flights, search, statusFilter]);

  const pageCount = Math.max(1, Math.ceil(visibleFlights.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pagedFlights = visibleFlights.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  const selectedFlight = flights.find((f) => f._id === selectedFlightId);
  const isScheduled = selectedFlight?.status === 'Scheduled';

  async function loadBookings(flightId: string) {
    setBookingsLoading(true);
    setBookingsError('');
    setBookings([]);

    try {
      const data = await apiRequest<Booking[]>(`/flights/${flightId}/bookings`);
      setBookings(data);
    } catch (err) {
      setBookingsError(
        err instanceof Error ? err.message : 'Could not load bookings.',
      );
    } finally {
      setBookingsLoading(false);
    }
  }

  function openFlight(flight: Flight, nextTab: PanelTab = 'schedule') {
    setSelectedFlightId(flight._id);
    setFeedback(null);
    setShowCabinForm(false);
    setEditingCabinClass('');
    setEditFlightForm({
      departureTime: toAirportLocalInput(
        flight.departureTime,
        airportTimeZone(flight.departureAirportId),
      ),
      arrivalTime: toAirportLocalInput(
        flight.arrivalTime,
        airportTimeZone(flight.arrivalAirportId),
      ),
    });
    setTab(nextTab);

    if (nextTab === 'passengers') {
      loadBookings(flight._id);
    }
  }

  function changeTab(nextTab: PanelTab) {
    setTab(nextTab);
    setFeedback(null);

    if (nextTab === 'passengers' && selectedFlightId) {
      loadBookings(selectedFlightId);
    }
  }

  function closePanel() {
    setSelectedFlightId('');
    setShowCabinForm(false);
    setEditingCabinClass('');
    setFeedback(null);
  }

  const handleCreateFlight = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreatingFlight(true);
    setFeedback(null);

    try {
      await apiRequest('/flights', {
        method: 'POST',
        body: JSON.stringify(flightForm),
      });

      await reloadFlights();
      setFlightForm({
        flightNumber: '',
        departureAirportId: '',
        arrivalAirportId: '',
        departureTime: '',
        arrivalTime: '',
      });
      setShowCreateForm(false);
      showSuccess('Flight created successfully.');
    } catch (err) {
      showError(err, 'Could not create flight.');
    } finally {
      setCreatingFlight(false);
    }
  };

  const handleUpdateFlight = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedFlightId) return;

    setSavingFlight(true);
    setFeedback(null);

    try {
      await apiRequest(`/flights/${selectedFlightId}`, {
        method: 'PATCH',
        body: JSON.stringify(editFlightForm),
      });

      await reloadFlights();
      showSuccess(
        'Schedule updated. Booked passengers were notified of the change.',
      );
    } catch (err) {
      showError(err, 'Could not update flight.');
    } finally {
      setSavingFlight(false);
    }
  };

  const handleCancelFlight = async () => {
    if (!selectedFlight) return;

    const confirmed = await confirm({
      message: `Cancel flight ${selectedFlight.flightNumber}?`,
      details: ['Confirmed passengers will be refunded and notified.'],
      confirmLabel: 'Cancel flight',
      danger: true,
    });
    if (!confirmed) return;

    setFeedback(null);

    try {
      const result = await apiRequest<{
        cancelledBookings: number;
        refundedBookings: number;
      }>(`/flights/${selectedFlight._id}/cancel`, { method: 'POST' });

      await reloadFlights();
      showSuccess(
        `Flight ${selectedFlight.flightNumber} cancelled. ${result.cancelledBookings} booking(s) cancelled, ${result.refundedBookings} refund(s) started.`,
      );
    } catch (err) {
      showError(err, 'Could not cancel flight.');
    }
  };

  const handleAddCabin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedFlightId) return;

    setSavingCabin(true);
    setFeedback(null);

    try {
      await apiRequest(`/flights/${selectedFlightId}/cabins`, {
        method: 'POST',
        body: JSON.stringify({
          ...cabinForm,
          capacity: Number(cabinForm.capacity),
          price: Number(cabinForm.price),
          freeBaggageAllowance: Number(cabinForm.freeBaggageAllowance),
          maxBaggageWeightKg: Number(cabinForm.maxBaggageWeightKg),
        }),
      });

      await reloadFlights();
      setShowCabinForm(false);
      showSuccess('Cabin added successfully.');
    } catch (err) {
      showError(err, 'Could not add cabin.');
    } finally {
      setSavingCabin(false);
    }
  };

  const handleUpdateCabin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedFlightId || !editingCabinClass) return;

    setSavingCabin(true);
    setFeedback(null);

    try {
      await apiRequest(
        `/flights/${selectedFlightId}/cabins/${encodeURIComponent(editingCabinClass)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            capacity: Number(editCabinForm.capacity),
            price: Number(editCabinForm.price),
          }),
        },
      );

      await reloadFlights();
      setEditingCabinClass('');
      showSuccess('Cabin updated successfully.');
    } catch (err) {
      showError(err, 'Could not update cabin.');
    } finally {
      setSavingCabin(false);
    }
  };

  async function handleExportPassengers(flightId: string) {
    setFeedback(null);

    try {
      const passengers = await apiRequest<any[]>(
        `/flights/${flightId}/passengers/export`,
      );

      if (passengers.length === 0) {
        showSuccess('No passengers to export for this flight.');
        return;
      }

      const headers = [
        'Booking Reference',
        'Full Name',
        'Date of Birth',
        'Passport Number',
        'Cabin Class',
      ];

      const rows = passengers.map((p) => [
        p.bookingReference,
        p.fullName,
        p.dateOfBirth,
        p.passportNumber,
        p.cabinClass,
      ]);

      const csv = [headers, ...rows]
        .map((row) =>
          row
            .map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`)
            .join(','),
        )
        .join('\n');

      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `flight-${flightId}-passengers.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      showError(err, 'CSV export failed.');
    }
  }

  const pageWrapper = {
    minHeight: '100vh',
    background: colors.background,
    color: colors.text,
    fontFamily: font.family,
  } as const;

  if (authLoading || loading) {
    return (
      <main style={{ ...pageWrapper, padding: space.xl }}>
        Loading airline dashboard...
      </main>
    );
  }

  if (error) {
    return (
      <main style={{ ...pageWrapper, padding: space.xl }}>
        <div style={{ maxWidth: 900, margin: '0 auto' }}>
          <PageHeader title="Airline Moderator Dashboard" />
          <Notice tone="danger">{error}</Notice>
        </div>
      </main>
    );
  }

  const passengerCount = bookings.reduce(
    (sum, booking) => sum + (booking.passengers?.length ?? 0),
    0,
  );

  return (
    <main style={pageWrapper}>
      {dialog}
      <div style={{ maxWidth: 1200, margin: '0 auto', padding: `${space.xl}px ${space.lg}px` }}>
        <PageHeader
          title="Airline Moderator Dashboard"
          description={
            airline
              ? `${airline.name} (${airline.code}) · ${user?.fullName ?? ''}`
              : undefined
          }
          actions={
            <Button
              onClick={() => {
                setShowCreateForm(!showCreateForm);
                setFeedback(null);
              }}
            >
              {showCreateForm ? 'Close form' : '+ Create flight'}
            </Button>
          }
        />

        <section
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: space.md,
          }}
        >
          <StatCard label="Total flights" value={flights.length} />
          <StatCard
            label="Scheduled"
            value={flights.filter((f) => f.status === 'Scheduled').length}
          />
          <StatCard
            label="Cancelled"
            value={flights.filter((f) => f.status === 'Cancelled').length}
          />
          <StatCard label="Airports available" value={airports.length} />
        </section>

        {airline && (
          <AirlineSettingsPanel
            airline={airline}
            onSaved={(updated) => setAirline(updated)}
          />
        )}

        <section style={{ marginTop: space.xl }}>
          <h2 style={{ fontSize: 20, fontWeight: 700, margin: `0 0 ${space.md}px` }}>
            Airline flights
          </h2>

          {feedback && <Notice tone={feedback.tone}>{feedback.text}</Notice>}

          {showCreateForm && (
            <Card style={{ marginBottom: space.lg }}>
              <form onSubmit={handleCreateFlight}>
                <h3 style={{ marginTop: 0 }}>Create new flight</h3>

                <Field id="flight-number" label="Flight number">
                  <input
                    id="flight-number"
                    required
                    style={inputStyle}
                    value={flightForm.flightNumber}
                    onChange={(e) =>
                      setFlightForm({ ...flightForm, flightNumber: e.target.value })
                    }
                    placeholder="e.g. GU101"
                  />
                </Field>

                <Field id="dep-airport" label="Departure airport">
                  <select
                    id="dep-airport"
                    required
                    style={inputStyle}
                    value={flightForm.departureAirportId}
                    onChange={(e) =>
                      setFlightForm({
                        ...flightForm,
                        departureAirportId: e.target.value,
                      })
                    }
                  >
                    <option value="">Select departure airport</option>
                    {airports.map((airport) => (
                      <option key={airport._id} value={airport._id}>
                        {airport.iataCode} - {airport.city}, {airport.country}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field id="arr-airport" label="Arrival airport">
                  <select
                    id="arr-airport"
                    required
                    style={inputStyle}
                    value={flightForm.arrivalAirportId}
                    onChange={(e) =>
                      setFlightForm({
                        ...flightForm,
                        arrivalAirportId: e.target.value,
                      })
                    }
                  >
                    <option value="">Select arrival airport</option>
                    {airports.map((airport) => (
                      <option key={airport._id} value={airport._id}>
                        {airport.iataCode} - {airport.city}, {airport.country}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field
                  id="dep-time"
                  label="Departure date and time"
                  hint="Airport local time"
                >
                  <input
                    id="dep-time"
                    required
                    type="datetime-local"
                    style={inputStyle}
                    value={flightForm.departureTime}
                    onChange={(e) =>
                      setFlightForm({ ...flightForm, departureTime: e.target.value })
                    }
                  />
                </Field>

                <Field
                  id="arr-time"
                  label="Arrival date and time"
                  hint="Airport local time"
                >
                  <input
                    id="arr-time"
                    required
                    type="datetime-local"
                    style={inputStyle}
                    value={flightForm.arrivalTime}
                    onChange={(e) =>
                      setFlightForm({ ...flightForm, arrivalTime: e.target.value })
                    }
                  />
                </Field>

                <Button type="submit" disabled={creatingFlight}>
                  {creatingFlight ? 'Creating...' : 'Create flight'}
                </Button>
              </form>
            </Card>
          )}

          {selectedFlight && (
            <Card style={{ marginBottom: space.lg }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  flexWrap: 'wrap',
                  gap: space.sm,
                }}
              >
                <div>
                  <h2 style={{ margin: 0, fontSize: 22 }}>
                    {selectedFlight.flightNumber}{' '}
                    <Badge tone={statusTone(selectedFlight.status)}>
                      {selectedFlight.status || '-'}
                    </Badge>
                  </h2>
                  <p style={{ margin: `${space.xs}px 0 0`, color: colors.textMuted }}>
                    {getAirportName(selectedFlight.departureAirportId)} →{' '}
                    {getAirportName(selectedFlight.arrivalAirportId)}
                  </p>
                </div>
                <Button variant="ghost" onClick={closePanel}>
                  Close
                </Button>
              </div>

              <div
                role="tablist"
                style={{ display: 'flex', gap: space.sm, marginTop: space.md, flexWrap: 'wrap' }}
              >
                <Button
                  role="tab"
                  aria-selected={tab === 'schedule'}
                  variant={tab === 'schedule' ? 'primary' : 'ghost'}
                  onClick={() => changeTab('schedule')}
                >
                  Schedule
                </Button>
                <Button
                  role="tab"
                  aria-selected={tab === 'cabins'}
                  variant={tab === 'cabins' ? 'primary' : 'ghost'}
                  onClick={() => changeTab('cabins')}
                >
                  Cabins ({selectedFlight.cabins?.length ?? 0})
                </Button>
                <Button
                  role="tab"
                  aria-selected={tab === 'passengers'}
                  variant={tab === 'passengers' ? 'primary' : 'ghost'}
                  onClick={() => changeTab('passengers')}
                >
                  Passengers & bookings
                </Button>
              </div>

              {tab === 'schedule' && (
                <div style={{ marginTop: space.lg }}>
                  {!isScheduled && (
                    <Notice tone="warning">
                      This flight is {selectedFlight.status}. Schedule changes and
                      cancellation are only available for scheduled flights.
                    </Notice>
                  )}

                  <form onSubmit={handleUpdateFlight}>
                    <p style={{ color: colors.textMuted, marginTop: 0 }}>
                      Times are in airport local time. Passengers with active
                      bookings are notified of any change.
                    </p>

                    <Field id="edit-dep" label="Departure date and time">
                      <input
                        id="edit-dep"
                        required
                        type="datetime-local"
                        disabled={!isScheduled}
                        style={inputStyle}
                        value={editFlightForm.departureTime}
                        onChange={(e) =>
                          setEditFlightForm({
                            ...editFlightForm,
                            departureTime: e.target.value,
                          })
                        }
                      />
                    </Field>

                    <Field id="edit-arr" label="Arrival date and time">
                      <input
                        id="edit-arr"
                        required
                        type="datetime-local"
                        disabled={!isScheduled}
                        style={inputStyle}
                        value={editFlightForm.arrivalTime}
                        onChange={(e) =>
                          setEditFlightForm({
                            ...editFlightForm,
                            arrivalTime: e.target.value,
                          })
                        }
                      />
                    </Field>

                    <Button type="submit" disabled={!isScheduled || savingFlight}>
                      {savingFlight ? 'Saving...' : 'Save schedule'}
                    </Button>
                  </form>

                  <div
                    style={{
                      marginTop: space.xl,
                      paddingTop: space.md,
                      borderTop: `1px solid ${colors.border}`,
                    }}
                  >
                    <p style={{ color: colors.textMuted, marginTop: 0 }}>
                      Cancelling cancels every booking on this flight, refunds
                      confirmed passengers, and notifies them.
                    </p>
                    <Button
                      variant="danger"
                      disabled={!isScheduled}
                      onClick={handleCancelFlight}
                    >
                      Cancel flight
                    </Button>
                  </div>
                </div>
              )}

              {tab === 'cabins' && (
                <div style={{ marginTop: space.lg }}>
                  {!isScheduled && (
                    <Notice tone="warning">
                      This flight is {selectedFlight.status}, so its cabins are
                      read-only.
                    </Notice>
                  )}

                  <Button
                    disabled={!isScheduled}
                    variant={showCabinForm ? 'ghost' : 'primary'}
                    onClick={() => {
                      setShowCabinForm(!showCabinForm);
                      setEditingCabinClass('');
                      setFeedback(null);
                    }}
                  >
                    {showCabinForm ? 'Close' : '+ Add cabin'}
                  </Button>

                  {showCabinForm && (
                    <Card style={{ marginTop: space.md }}>
                      <form onSubmit={handleAddCabin}>
                        <h3 style={{ marginTop: 0 }}>Add cabin</h3>

                        <Field id="cabin-class" label="Cabin class">
                          <select
                            id="cabin-class"
                            style={inputStyle}
                            value={cabinForm.cabinClass}
                            onChange={(e) =>
                              setCabinForm({ ...cabinForm, cabinClass: e.target.value })
                            }
                          >
                            <option>Economy</option>
                            <option>Premium Economy</option>
                            <option>Business</option>
                            <option>First</option>
                          </select>
                        </Field>

                        <Field id="cabin-capacity" label="Capacity">
                          <input
                            id="cabin-capacity"
                            type="number"
                            min="1"
                            required
                            style={inputStyle}
                            value={cabinForm.capacity}
                            onChange={(e) =>
                              setCabinForm({
                                ...cabinForm,
                                capacity: Number(e.target.value),
                              })
                            }
                          />
                        </Field>

                        <Field id="cabin-price" label="Price (EGP)">
                          <input
                            id="cabin-price"
                            type="number"
                            min="0.01"
                            step="0.01"
                            required
                            style={inputStyle}
                            value={cabinForm.price}
                            onChange={(e) =>
                              setCabinForm({ ...cabinForm, price: Number(e.target.value) })
                            }
                          />
                        </Field>

                        <Field id="cabin-bags" label="Free baggage allowance (bags)">
                          <input
                            id="cabin-bags"
                            type="number"
                            min="0"
                            required
                            style={inputStyle}
                            value={cabinForm.freeBaggageAllowance}
                            onChange={(e) =>
                              setCabinForm({
                                ...cabinForm,
                                freeBaggageAllowance: Number(e.target.value),
                              })
                            }
                          />
                        </Field>

                        <Field id="cabin-kg" label="Maximum baggage weight (kg)">
                          <input
                            id="cabin-kg"
                            type="number"
                            min="0.01"
                            step="0.1"
                            required
                            style={inputStyle}
                            value={cabinForm.maxBaggageWeightKg}
                            onChange={(e) =>
                              setCabinForm({
                                ...cabinForm,
                                maxBaggageWeightKg: Number(e.target.value),
                              })
                            }
                          />
                        </Field>

                        <Button type="submit" disabled={savingCabin}>
                          {savingCabin ? 'Saving...' : 'Add cabin'}
                        </Button>
                      </form>
                    </Card>
                  )}

                  {(selectedFlight.cabins?.length ?? 0) === 0 ? (
                    <EmptyState title="No cabins yet" description="Add a cabin so passengers can book this flight." />
                  ) : (
                    <div style={{ overflowX: 'auto', marginTop: space.md }}>
                      <table style={tableStyles.table}>
                        <thead>
                          <tr>
                            <th style={tableStyles.th}>Cabin</th>
                            <th style={tableStyles.th}>Capacity</th>
                            <th style={tableStyles.th}>Seats free</th>
                            <th style={tableStyles.th}>Price (EGP)</th>
                            <th style={tableStyles.th}>Baggage</th>
                            <th style={tableStyles.th}></th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedFlight.cabins.map((cabin) => (
                            <tr key={cabin.cabinClass}>
                              <td style={tableStyles.td}>
                                <strong>{cabin.cabinClass}</strong>
                              </td>
                              <td style={tableStyles.td}>{cabin.capacity}</td>
                              <td style={tableStyles.td}>{cabin.available}</td>
                              <td style={tableStyles.td}>{cabin.price}</td>
                              <td style={tableStyles.td}>
                                {cabin.freeBaggageAllowance} free bag(s),{' '}
                                {cabin.maxBaggageWeightKg} kg max
                              </td>
                              <td style={tableStyles.td}>
                                <Button
                                  variant="ghost"
                                  disabled={!isScheduled}
                                  onClick={() => {
                                    setEditingCabinClass(cabin.cabinClass);
                                    setEditCabinForm({
                                      capacity: cabin.capacity,
                                      price: cabin.price,
                                    });
                                    setShowCabinForm(false);
                                    setFeedback(null);
                                  }}
                                >
                                  Edit
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {editingCabinClass && (
                    <Card style={{ marginTop: space.md }}>
                      <form onSubmit={handleUpdateCabin}>
                        <h3 style={{ marginTop: 0 }}>
                          Edit {editingCabinClass} cabin
                        </h3>

                        <Field id="edit-cabin-capacity" label="Capacity">
                          <input
                            id="edit-cabin-capacity"
                            type="number"
                            min="1"
                            required
                            style={inputStyle}
                            value={editCabinForm.capacity}
                            onChange={(e) =>
                              setEditCabinForm({
                                ...editCabinForm,
                                capacity: Number(e.target.value),
                              })
                            }
                          />
                        </Field>

                        <Field id="edit-cabin-price" label="Price (EGP)">
                          <input
                            id="edit-cabin-price"
                            type="number"
                            min="0.01"
                            step="0.01"
                            required
                            style={inputStyle}
                            value={editCabinForm.price}
                            onChange={(e) =>
                              setEditCabinForm({
                                ...editCabinForm,
                                price: Number(e.target.value),
                              })
                            }
                          />
                        </Field>

                        <Button type="submit" disabled={savingCabin}>
                          {savingCabin ? 'Saving...' : 'Save changes'}
                        </Button>{' '}
                        <Button variant="ghost" onClick={() => setEditingCabinClass('')}>
                          Close
                        </Button>
                      </form>
                    </Card>
                  )}
                </div>
              )}

              {tab === 'passengers' && (
                <div style={{ marginTop: space.lg }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: space.sm,
                    }}
                  >
                    <p style={{ margin: 0, color: colors.textMuted }}>
                      {bookingsLoading
                        ? 'Loading...'
                        : `${bookings.length} booking(s), ${passengerCount} passenger(s)`}
                    </p>
                    <div style={{ display: 'flex', gap: space.sm }}>
                      <Button variant="ghost" onClick={() => loadBookings(selectedFlight._id)}>
                        Refresh
                      </Button>
                      <Button onClick={() => handleExportPassengers(selectedFlight._id)}>
                        Export passengers CSV
                      </Button>
                    </div>
                  </div>

                  {bookingsError && <Notice tone="danger">{bookingsError}</Notice>}

                  {!bookingsLoading && !bookingsError && bookings.length === 0 && (
                    <EmptyState title="No bookings for this flight yet." />
                  )}

                  {bookings.map((booking) => (
                    <Card key={booking._id} style={{ marginTop: space.md, padding: space.md }}>
                      <div style={{ display: 'flex', gap: space.sm, flexWrap: 'wrap', alignItems: 'center' }}>
                        <strong>{booking.reference || booking._id}</strong>
                        <Badge tone={booking.status === 'CANCELLED' ? 'danger' : 'info'}>
                          {booking.status}
                        </Badge>
                        <span style={{ color: colors.textMuted }}>
                          {booking.cabinClass} · {booking.seats} seat(s) · EGP{' '}
                          {booking.totalPrice}
                        </span>
                      </div>

                      <div style={{ overflowX: 'auto', marginTop: space.sm }}>
                        <table style={tableStyles.table}>
                          <thead>
                            <tr>
                              <th style={tableStyles.th}>Passenger</th>
                              <th style={tableStyles.th}>Passport</th>
                              <th style={tableStyles.th}>Date of birth</th>
                            </tr>
                          </thead>
                          <tbody>
                            {booking.passengers?.map((passenger, index) => (
                              <tr key={index}>
                                <td style={tableStyles.td}>{passenger.fullName}</td>
                                <td style={tableStyles.td}>{passenger.passportNumber}</td>
                                <td style={tableStyles.td}>
                                  {passenger.dateOfBirth
                                    ? formatDate(passenger.dateOfBirth).split(',')[0]
                                    : '-'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </Card>
          )}

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: space.sm,
              alignItems: 'flex-end',
              marginBottom: space.md,
            }}
          >
            <Field id="flight-search" label="Search by flight number">
              <input
                id="flight-search"
                placeholder="e.g. SD106"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                style={{ ...inputStyle, width: 240, marginBottom: 0 }}
              />
            </Field>
            <Field id="status-filter" label="Status">
              <select
                id="status-filter"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                style={{ ...inputStyle, width: 200, marginBottom: 0 }}
              >
                <option value="All">All statuses</option>
                <option value="Scheduled">Scheduled</option>
                <option value="Cancelled">Cancelled</option>
                <option value="Departed">Departed</option>
              </select>
            </Field>
            <span style={{ color: colors.textMuted, paddingBottom: space.sm }}>
              {visibleFlights.length} flight(s)
            </span>
          </div>

          {flights.length === 0 ? (
            <EmptyState title="No flights yet" description="Create your first flight to start selling seats." />
          ) : visibleFlights.length === 0 ? (
            <EmptyState title="No flights match your search" />
          ) : (
            <Card style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{ overflowX: 'auto' }}>
                <table style={tableStyles.table}>
                  <thead>
                    <tr>
                      <th style={tableStyles.th}>Flight</th>
                      <th style={tableStyles.th}>Route</th>
                      <th style={tableStyles.th}>Departure</th>
                      <th style={tableStyles.th}>Arrival</th>
                      <th style={tableStyles.th}>Status</th>
                      <th style={tableStyles.th}>Seats free / total</th>
                      <th style={tableStyles.th}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedFlights.map((flight) => {
                      const isSelected = flight._id === selectedFlightId;

                      return (
                        <tr
                          key={flight._id}
                          style={{
                            background: isSelected ? colors.primarySoft : 'transparent',
                          }}
                        >
                          <td style={tableStyles.td}>
                            <strong>{flight.flightNumber || '-'}</strong>
                          </td>
                          <td style={tableStyles.td}>
                            {getAirportName(flight.departureAirportId)} →{' '}
                            {getAirportName(flight.arrivalAirportId)}
                          </td>
                          <td style={tableStyles.td}>{formatDate(flight.departureTime)}</td>
                          <td style={tableStyles.td}>{formatDate(flight.arrivalTime)}</td>
                          <td style={tableStyles.td}>
                            <Badge tone={statusTone(flight.status)}>
                              {flight.status || '-'}
                            </Badge>
                          </td>
                          <td style={{ ...tableStyles.td, fontVariantNumeric: 'tabular-nums' }}>
                            {seatSummary(flight)}
                          </td>
                          <td style={tableStyles.td}>
                            <div style={{ display: 'flex', gap: space.sm }}>
                              <Button onClick={() => openFlight(flight, 'schedule')}>
                                Manage
                              </Button>
                              <Button
                                variant="ghost"
                                onClick={() => openFlight(flight, 'passengers')}
                              >
                                Passengers
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {visibleFlights.length > 0 && (
            <div
              style={{
                display: 'flex',
                gap: space.sm,
                alignItems: 'center',
                marginTop: space.md,
              }}
            >
              <Button
                variant="ghost"
                disabled={currentPage <= 1}
                onClick={() => setPage(currentPage - 1)}
              >
                Previous
              </Button>
              <span>
                Page {currentPage} of {pageCount}
              </span>
              <Button
                variant="ghost"
                disabled={currentPage >= pageCount}
                onClick={() => setPage(currentPage + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

export default function AirlineModeratorPage() {
  return (
    <RouteGuard requireAuth allowedRoles={['airline_moderator']}>
      <DashboardContent />
    </RouteGuard>
  );
}