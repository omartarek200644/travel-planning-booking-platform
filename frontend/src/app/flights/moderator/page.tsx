
'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { RouteGuard } from '@/lib/route-guards';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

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

type Cabin = {
  _id: string;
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

function DashboardContent() {
  const { user, loading: authLoading } = useAuth();

  const [airline, setAirline] = useState<Airline | null>(null);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [selectedBookings, setSelectedBookings] = useState<any[]>([]);
const [bookingsFlightId, setBookingsFlightId] = useState('');
const [bookingsLoading, setBookingsLoading] = useState(false);
  const [airports, setAirports] = useState<Airport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
const [creatingFlight, setCreatingFlight] = useState(false);
const [formMessage, setFormMessage] = useState('');

const [flightForm, setFlightForm] = useState({
  flightNumber: '',
  departureAirportId: '',
  arrivalAirportId: '',
  departureTime: '',
  arrivalTime: '',
});
const [selectedFlightId, setSelectedFlightId] = useState('');
const [showCabinForm, setShowCabinForm] = useState(false);
const [savingCabin, setSavingCabin] = useState(false);
const [cabinMessage, setCabinMessage] = useState('');
const [editingCabin, setEditingCabin] = useState(false);
const [selectedCabinId, setSelectedCabinId] = useState('');

const [editCabinForm, setEditCabinForm] = useState({
  capacity: 100,
  price: 300,
});

const [cabinForm, setCabinForm] = useState({
  cabinClass: 'Economy',
  capacity: 100,
  price: 300,
  freeBaggageAllowance: 1,
  maxBaggageWeightKg: 23,
});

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

        const [airlineData, flightData, airportData] =
          await Promise.all([
            apiRequest<Airline>(
              `/airlines/${user!.assignedAirlineId}`,
            ),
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
            err instanceof Error
              ? err.message
              : 'Could not load dashboard.',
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
  const handleCreateFlight = async (event: React.FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  setCreatingFlight(true);
  setFormMessage('');

  try {
    await apiRequest('/flights', {
      method: 'POST',
      body: JSON.stringify(flightForm),
    });

    setFormMessage('Flight created successfully!');
    setFlightForm({
      flightNumber: '',
      departureAirportId: '',
      arrivalAirportId: '',
      departureTime: '',
      arrivalTime: '',
    });

    const updatedFlights = await apiRequest<Flight[]>(
      '/flights/airline/my-flights',
    );
    setFlights(updatedFlights);
    setShowCreateForm(false);
  } catch (err) {
    setFormMessage(
      err instanceof Error ? err.message : 'Could not create flight.',
    );
  } finally {
    setCreatingFlight(false);
  }
};
const handleAddCabin = async (event: React.FormEvent<HTMLFormElement>) => {
  event.preventDefault();

  if (!selectedFlightId) return;

  setSavingCabin(true);
  setCabinMessage('');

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

    const updatedFlights = await apiRequest<Flight[]>(
      '/flights/airline/my-flights',
    );

    setFlights(updatedFlights);
    setCabinMessage('Cabin added successfully!');
    setShowCabinForm(false);
  } catch (err) {
    setCabinMessage(
      err instanceof Error ? err.message : 'Could not add cabin.',
    );
  } finally {
    setSavingCabin(false);
  }
};
const handleUpdateCabin = async (
  event: React.FormEvent<HTMLFormElement>,
) => {
  event.preventDefault();

  if (!selectedFlightId || !selectedCabinId) return;

  setSavingCabin(true);
  setCabinMessage('');

  try {
    await apiRequest(
      `/flights/${selectedFlightId}/cabins/${selectedCabinId}`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          capacity: Number(editCabinForm.capacity),
          price: Number(editCabinForm.price),
        }),
      },
    );

    const updatedFlights = await apiRequest<Flight[]>(
      '/flights/airline/my-flights',
    );

    setFlights(updatedFlights);
    setCabinMessage('Cabin updated successfully!');
    setEditingCabin(false);
  } catch (err) {
    setCabinMessage(
      err instanceof Error ? err.message : 'Could not update cabin.',
    );
  } finally {
    setSavingCabin(false);
  }
};
async function handleViewBookings(flightId: string) {
  setBookingsFlightId(flightId);
  setBookingsLoading(true);
  setSelectedBookings([]);

  try {
    const data = await apiRequest<any[]>(
      `/flights/${flightId}/bookings`,
    );

    setSelectedBookings(data);
  } catch (err) {
    setError(
      err instanceof Error ? err.message : 'Could not load bookings.',
    );
  } finally {
    setBookingsLoading(false);
  }
}
async function handleExportPassengers(flightId: string) {
  try {
    const passengers = await apiRequest<any[]>(
      `/flights/${flightId}/passengers/export`,
    );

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
        row.map((value) =>
          `"${String(value ?? '').replace(/"/g, '""')}"`,
        ).join(','),
      )
      .join('\n');

    const blob = new Blob([csv], {
      type: 'text/csv;charset=utf-8;',
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `flight-${flightId}-passengers.csv`;
    link.click();
    URL.revokeObjectURL(url);
  } catch (err) {
    setError(
      err instanceof Error ? err.message : 'CSV export failed.',
    );
  }
}

  if (authLoading || loading) {
    return <main style={{ padding: 32 }}>Loading airline dashboard...</main>;
  }

  if (error) {
    return (
      <main style={{ maxWidth: 900, margin: '40px auto', padding: 24 }}>
        <h1>Airline Moderator Dashboard</h1>
        <p style={{ color: '#dc2626' }}>{error}</p>
      </main>
    );
  }

  return (
    <main
      style={{
        maxWidth: 1200,
        margin: '32px auto',
        padding: 24,
        color: 'var(--foreground)',
      }}
    >
      <h1>Airline Moderator Dashboard</h1>

      {airline && (
        <section
          style={{
            padding: 24,
            marginTop: 24,
            border: '1px solid var(--border)',
            borderRadius: 12,
          }}
        >
          <h2>{airline.name}</h2>
          <p>Airline code: {airline.code}</p>
          <p>Assigned moderator: {user?.fullName}</p>
        </section>
      )}

      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: 16,
          marginTop: 24,
        }}
      >
        <StatCard label="Total Flights" value={flights.length} />
        <StatCard
          label="Scheduled"
          value={flights.filter((f) => f.status === 'Scheduled').length}
        />
        <StatCard
          label="Cancelled"
          value={flights.filter((f) => f.status === 'Cancelled').length}
        />
        <StatCard
          label="Airports Available"
          value={airports.length}
        />
      </section>

      <section style={{ marginTop: 32 }}>
        <h2>Airline Flights</h2>
        <div style={{ marginBottom: 20 }}>
  <button
    type="button"
    style={{
      padding: '12px 20px',
      background: '#2563eb',
      color: '#fff',
      border: 0,
      borderRadius: 8,
      cursor: 'pointer',
    }}
    onClick={() => {
      setShowCreateForm(!showCreateForm);
      setFormMessage('');
    }}
  >
    {showCreateForm ? 'Close Form' : '+ Create Flight'}
  </button>
</div>

{showCreateForm && (
  <form
    onSubmit={handleCreateFlight}
    style={{
      border: '1px solid var(--border)',
      borderRadius: 12,
      padding: 20,
      marginBottom: 24,
    }}
  >
    <h3>Create New Flight</h3>

    <label>Flight Number</label>
    <input
      required
      value={flightForm.flightNumber}
      onChange={(e) =>
        setFlightForm({ ...flightForm, flightNumber: e.target.value })
      }
      placeholder="e.g. GU101"
    />

    <label>Departure Airport</label>
    <select
      required
      value={flightForm.departureAirportId}
      onChange={(e) =>
        setFlightForm({ ...flightForm, departureAirportId: e.target.value })
      }
    >
      <option value="">Select departure airport</option>
      {airports.map((airport) => (
        <option key={airport._id} value={airport._id}>
          {airport.iataCode} - {airport.city}, {airport.country}
        </option>
      ))}
    </select>

    <label>Arrival Airport</label>
    <select
      required
      value={flightForm.arrivalAirportId}
      onChange={(e) =>
        setFlightForm({ ...flightForm, arrivalAirportId: e.target.value })
      }
    >
      <option value="">Select arrival airport</option>
      {airports.map((airport) => (
        <option key={airport._id} value={airport._id}>
          {airport.iataCode} - {airport.city}, {airport.country}
        </option>
      ))}
    </select>

    <label>Departure Date and Time (local airport time)</label>
    <input
      required
      type="datetime-local"
      value={flightForm.departureTime}
      onChange={(e) =>
        setFlightForm({ ...flightForm, departureTime: e.target.value })
      }
    />

    <label>Arrival Date and Time (local airport time)</label>
    <input
      required
      type="datetime-local"
      value={flightForm.arrivalTime}
      onChange={(e) =>
        setFlightForm({ ...flightForm, arrivalTime: e.target.value })
      }
    />

    <button type="submit" disabled={creatingFlight}>
      {creatingFlight ? 'Creating...' : 'Create Flight'}
    </button>

    {formMessage && <p>{formMessage}</p>}
  </form>
)}
{showCabinForm && (
  <form
    onSubmit={handleAddCabin}
    style={{
      padding: 20,
      marginBottom: 24,
      border: '1px solid var(--border)',
      borderRadius: 12,
    }}
  >
    <h3>Manage Cabins</h3>

    <p>Flight ID: {selectedFlightId}</p>

    <label>Cabin Class</label>
    <select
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

    <label>Capacity</label>
    <input
      type="number"
      min="1"
      required
      value={cabinForm.capacity}
      onChange={(e) =>
        setCabinForm({ ...cabinForm, capacity: Number(e.target.value) })
      }
    />

    <label>Price (EGP)</label>
    <input
      type="number"
      min="0.01"
      step="0.01"
      required
      value={cabinForm.price}
      onChange={(e) =>
        setCabinForm({ ...cabinForm, price: Number(e.target.value) })
      }
    />

    <label>Free Baggage Allowance (bags)</label>
    <input
      type="number"
      min="0"
      required
      value={cabinForm.freeBaggageAllowance}
      onChange={(e) =>
        setCabinForm({
          ...cabinForm,
          freeBaggageAllowance: Number(e.target.value),
        })
      }
    />

    <label>Maximum Baggage Weight (kg)</label>
    <input
      type="number"
      min="0.01"
      step="0.1"
      required
      value={cabinForm.maxBaggageWeightKg}
      onChange={(e) =>
        setCabinForm({
          ...cabinForm,
          maxBaggageWeightKg: Number(e.target.value),
        })
      }
    />

    <button type="submit" disabled={savingCabin}>
      {savingCabin ? 'Saving...' : 'Add Cabin'}
    </button>

    <button
      type="button"
      onClick={() => setShowCabinForm(false)}
      style={{ marginLeft: 10 }}
    >
      Close
    </button>

    {cabinMessage && <p>{cabinMessage}</p>}
  </form>
)}
{editingCabin && (
  <form
    onSubmit={handleUpdateCabin}
    style={{
      padding: 20,
      marginBottom: 24,
      border: '1px solid var(--border)',
      borderRadius: 12,
    }}
  >
    <h3>Edit Cabin</h3>

    <label>Capacity</label>
    <input
      type="number"
      min="1"
      required
      value={editCabinForm.capacity}
      onChange={(e) =>
        setEditCabinForm({
          ...editCabinForm,
          capacity: Number(e.target.value),
        })
      }
    />

    <label>Price</label>
    <input
      type="number"
      min="0.01"
      step="0.01"
      required
      value={editCabinForm.price}
      onChange={(e) =>
        setEditCabinForm({
          ...editCabinForm,
          price: Number(e.target.value),
        })
      }
    />

    <button type="submit" disabled={savingCabin}>
      {savingCabin ? 'Saving...' : 'Save Changes'}
    </button>

    <button
      type="button"
      onClick={() => setEditingCabin(false)}
      style={{ marginLeft: 10 }}
    >
      Close
    </button>
  </form>
)}
{bookingsFlightId && (
  <div
    style={{
      marginTop: 24,
      padding: 20,
      border: '1px solid var(--border)',
      borderRadius: 12,
    }}
  >
    <h3>Flight Bookings</h3>

    <button
      type="button"
      onClick={() => setBookingsFlightId('')}
    >
      Close Bookings
    </button>

    {bookingsLoading ? (
      <p>Loading bookings...</p>
    ) : selectedBookings.length === 0 ? (
      <p>No bookings found for this flight.</p>
    ) : (
      selectedBookings.map((booking) => (
        <div
          key={booking._id}
          style={{
            padding: 12,
            marginTop: 12,
            border: '1px solid var(--border)',
            borderRadius: 8,
          }}
        >
          <strong>
            Booking: {booking.reference || booking._id}
          </strong>
          <p>Status: {booking.status}</p>
          <p>Cabin: {booking.cabinClass}</p>
          <p>Seats: {booking.seats}</p>
          <p>Total: EGP {booking.totalPrice}</p>

          <strong>Passengers</strong>

          {booking.passengers?.map((passenger: any, index: number) => (
            <p key={index}>
              {passenger.fullName} — Passport: {passenger.passportNumber}
            </p>
          ))}
        </div>
      ))
    )}
  </div>
)}
        {flights.length === 0 ? (
          <p>No flights have been created yet.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                marginTop: 16,
              }}
            >
              <thead>
                <tr>
                  <th style={cellStyle}>Flight</th>
                  <th style={cellStyle}>Departure</th>
                  <th style={cellStyle}>Arrival</th>
                  <th style={cellStyle}>Status</th>
                  <th style={cellStyle}>Cabins</th>
                </tr>
              </thead>
              <tbody>
                {flights.map((flight) => (
                  <tr key={flight._id}>
                    <td style={cellStyle}>{flight.flightNumber}</td>
                    <td style={cellStyle}>
                      {getAirportName(flight.departureAirportId)}
                      <br />
                      {formatDate(flight.departureTime)}
                    </td>
                    <td style={cellStyle}>
                      {getAirportName(flight.arrivalAirportId)}
                      <br />
                      {formatDate(flight.arrivalTime)}
                    </td>
                    <td style={cellStyle}>{flight.status}</td>
                   <td style={cellStyle}>
  <div>
    {flight.cabins?.length ?? 0} cabin(s)
  </div>

  {flight.cabins?.map((cabin) => (
    <div
      key={cabin._id}
      style={{
        marginTop: 8,
        padding: 8,
        border: '1px solid var(--border)',
        borderRadius: 8,
      }}
    >
      <strong>{cabin.cabinClass}</strong>
      <div>Capacity: {cabin.capacity}</div>
      <div>Price: EGP {cabin.price}</div>

      <button
        type="button"
        style={{ marginTop: 6, cursor: 'pointer' }}
        onClick={() => {
          setSelectedFlightId(flight._id);
          setSelectedCabinId(cabin._id);
          setEditCabinForm({
            capacity: cabin.capacity,
            price: cabin.price,
          });
          setEditingCabin(true);
          setShowCabinForm(false);
          setCabinMessage('');
        }}
      >
        Edit Cabin
      </button>
      <button
  type="button"
  style={{ marginTop: 10, marginLeft: 8, cursor: 'pointer' }}
  onClick={() => handleViewBookings(flight._id)}
>
  View Bookings
</button>
<button
  type="button"
  style={{ marginTop: 10, marginLeft: 8, cursor: 'pointer' }}
  onClick={() => handleExportPassengers(flight._id)}
>
  Export Passengers CSV
</button>
    </div>
  ))}

  <button
    type="button"
    style={{ marginTop: 10, cursor: 'pointer' }}
    onClick={() => {
      setSelectedFlightId(flight._id);
      setShowCabinForm(true);
      setEditingCabin(false);
      setCabinMessage('');
    }}
  >
    Add Cabin
  </button>
</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

function getAirportName(value: Airport | string) {
  if (typeof value === 'string') return value;
  return `${value.iataCode} - ${value.city}`;
}

function formatDate(value: string) {
  return new Date(value).toLocaleString();
}

function StatCard({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div
      style={{
        border: '1px solid var(--border)',
        borderRadius: 12,
        padding: 20,
      }}
    >
      <p style={{ margin: 0, opacity: 0.7 }}>{label}</p>
      <h2 style={{ marginBottom: 0 }}>{value}</h2>
    </div>
  );
}

const cellStyle = {
  padding: 12,
  borderBottom: '1px solid var(--border)',
  textAlign: 'left' as const,
};

export default function AirlineModeratorPage() {
  return (
    <RouteGuard requireAuth allowedRoles={['airline_moderator']}>
      <DashboardContent />
    </RouteGuard>
  );
}
