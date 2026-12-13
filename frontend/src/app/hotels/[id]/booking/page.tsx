'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { apiFetch } from '@/lib/api';

type Hotel = {
  _id: string;
  name: string;
  city: string;
  country: string;
  checkInTime?: string;
  checkOutTime?: string;
  cancellationPolicy?: string;
};

type Room = {
  _id: string;
  name: string;
  capacity: number;
  pricePerNight: number;
  totalUnits?: number;
};

// One room unit's occupants. Children's ages are 0-17.
type Occupant = {
  adults: number;
  childrenAges: number[];
};

const card: React.CSSProperties = {
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: '16px',
  padding: '24px',
  marginBottom: '24px',
  color: '#0f172a',
};

const primary: React.CSSProperties = {
  padding: '12px 20px',
  borderRadius: '10px',
  background: '#2563eb',
  color: '#ffffff',
  border: 'none',
  fontWeight: 600,
  cursor: 'pointer',
};

const smallField: React.CSSProperties = {
  padding: '8px',
  borderRadius: '8px',
  border: '1px solid #cbd5e1',
  width: '90px',
};

function errText(err: unknown) {
  return err instanceof Error ? err.message : 'Something went wrong.';
}

function nightsBetween(from: string, to: string) {
  const ms = new Date(to).getTime() - new Date(from).getTime();
  return Math.max(0, Math.round(ms / 86400000));
}

function unitGuests(unit: Occupant) {
  return unit.adults + unit.childrenAges.length;
}

// A unit is valid when it has at least one adult, children have ages 0-17,
// and the unit does not exceed the room's capacity.
function unitIsValid(unit: Occupant, capacity: number) {
  return (
    Number.isInteger(unit.adults) &&
    unit.adults >= 1 &&
    unit.childrenAges.every((age) => Number.isInteger(age) && age >= 0 && age <= 17) &&
    unitGuests(unit) <= capacity
  );
}

function BookingContent() {
  const { id } = useParams<{ id: string }>();
  const search = useSearchParams();
  const router = useRouter();

  const checkInDate = search.get('checkInDate') ?? '';
  const checkOutDate = search.get('checkOutDate') ?? '';
  const datesValid =
    Boolean(checkInDate && checkOutDate) &&
    new Date(checkOutDate) > new Date(checkInDate);
  const nights = datesValid ? nightsBetween(checkInDate, checkOutDate) : 0;

  const [hotel, setHotel] = useState<Hotel | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [occupancy, setOccupancy] = useState<Record<string, Occupant[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!datesValid) {
      setError('Pick valid check-in and check-out dates on the hotel page first.');
      setLoading(false);
      return;
    }

    let cancelled = false;

    // Guests are entered per room below, so the room list is not filtered by total guests.
    const roomQuery = new URLSearchParams({
      startDate: checkInDate,
      endDate: checkOutDate,
      guests: '1',
    }).toString();

    Promise.all([
      apiFetch<Hotel>(`/hotels/${id}`),
      apiFetch<{ rooms: Room[] }>(`/hotels/${id}/rooms/available?${roomQuery}`),
    ])
      .then(([hotelData, roomData]) => {
        if (cancelled) return;
        setHotel(hotelData);
        setRooms(roomData.rooms);
      })
      .catch((err) => {
        if (!cancelled) setError(errText(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, checkInDate, checkOutDate, datesValid]);

  const selected = rooms.filter((room) => (quantities[room._id] ?? 0) > 0);

  const total = selected.reduce(
    (sum, room) => sum + room.pricePerNight * quantities[room._id] * nights,
    0,
  );

  const totalGuests = selected.reduce(
    (sum, room) =>
      sum + (occupancy[room._id] ?? []).reduce((units, unit) => units + unitGuests(unit), 0),
    0,
  );

  const allValid =
    selected.length > 0 &&
    selected.every((room) => {
      const units = occupancy[room._id] ?? [];
      return (
        units.length === quantities[room._id] &&
        units.every((unit) => unitIsValid(unit, room.capacity))
      );
    });

  const canReview = allValid && datesValid;

  function setQuantity(room: Room, value: number) {
    const max = room.totalUnits ?? 1;
    const clamped = Math.min(max, Math.max(0, value));

    setQuantities((current) => ({ ...current, [room._id]: clamped }));

    setOccupancy((current) => {
      const existing = current[room._id] ?? [];
      const next = Array.from(
        { length: clamped },
        (_, index) => existing[index] ?? { adults: 1, childrenAges: [] },
      );
      return { ...current, [room._id]: next };
    });
  }

  function updateUnit(roomId: string, index: number, changes: Partial<Occupant>) {
    setOccupancy((current) => {
      const units = [...(current[roomId] ?? [])];
      units[index] = { ...units[index], ...changes };
      return { ...current, [roomId]: units };
    });
  }

  function setChildCount(roomId: string, index: number, count: number) {
    const safeCount = Math.max(0, Math.min(10, Number.isNaN(count) ? 0 : count));

    setOccupancy((current) => {
      const units = [...(current[roomId] ?? [])];
      const unit = units[index];
      const ages = Array.from({ length: safeCount }, (_, i) => unit.childrenAges[i] ?? 0);
      units[index] = { ...unit, childrenAges: ages };
      return { ...current, [roomId]: units };
    });
  }

  function setChildAge(roomId: string, index: number, childIndex: number, age: number) {
    setOccupancy((current) => {
      const units = [...(current[roomId] ?? [])];
      const ages = [...units[index].childrenAges];
      ages[childIndex] = age;
      units[index] = { ...units[index], childrenAges: ages };
      return { ...current, [roomId]: units };
    });
  }

  // The checkout page creates the reservation, after the traveler reviews
  // the rooms, accepts the policies and is signed in.
  function goToCheckout() {
    const roomsParam = JSON.stringify(
      selected.map((room) => ({
        roomId: room._id,
        quantity: quantities[room._id],
        occupancy: occupancy[room._id],
      })),
    );

    const query = new URLSearchParams({
      checkInDate,
      checkOutDate,
      guests: String(totalGuests),
      rooms: roomsParam,
    });

    router.push(`/hotels/${id}/checkout?${query.toString()}`);
  }

  if (loading) {
    return <p style={{ padding: '32px' }}>Loading rooms...</p>;
  }

  return (
    <main style={{ maxWidth: '900px', margin: '0 auto', padding: '32px 20px', minHeight: '100vh', background: '#f1f5f9', color: '#0f172a' }}>
      <Link href={`/hotels/${id}?${search.toString()}`} style={{ color: '#2563eb', fontWeight: 600, textDecoration: 'none' }}>
        ← Back to hotel
      </Link>

      <h1 style={{ fontSize: '32px', fontWeight: 800, margin: '16px 0 4px' }}>
        {hotel ? hotel.name : 'Book your rooms'}
      </h1>
      {hotel && (
        <p style={{ color: '#64748b', marginTop: 0 }}>
          {hotel.city}, {hotel.country}
        </p>
      )}

      <section style={card}>
        <p style={{ margin: 0 }}>
          {checkInDate} → {checkOutDate} · {nights} night(s) · {totalGuests} guest(s)
        </p>
      </section>

      {error && (
        <p role="alert" style={{ padding: '14px', background: '#fee2e2', color: '#991b1b', borderRadius: '10px', marginBottom: '24px' }}>
          {error}
        </p>
      )}

      {rooms.length === 0 && !error && <p>No rooms are free for these dates.</p>}

      {rooms.length > 0 && (
        <section style={card}>
          <h2 style={{ marginTop: 0 }}>Choose your rooms</h2>

          {rooms.map((room) => {
            const available = room.totalUnits ?? 1;
            const quantity = quantities[room._id] ?? 0;
            const units = occupancy[room._id] ?? [];

            return (
              <div
                key={room._id}
                style={{
                  padding: '16px 0',
                  borderBottom: '1px solid #e2e8f0',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '16px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <strong>{room.name}</strong>
                    <p style={{ margin: '4px 0', color: '#64748b' }}>
                      Up to {room.capacity} guest(s) per room · {room.pricePerNight.toFixed(2)} EGP / night
                      {room.totalUnits !== undefined && ` · ${room.totalUnits} available`}
                    </p>
                  </div>

                  {available <= 1 ? (
                    // Only one unit exists, so a yes/no checkbox is clearer than a number.
                    <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', fontWeight: 600 }}>
                      <input
                        type="checkbox"
                        checked={quantity === 1}
                        onChange={(e) => setQuantity(room, e.target.checked ? 1 : 0)}
                        style={{ width: '20px', height: '20px', accentColor: '#2563eb' }}
                      />
                      Book this room
                    </label>
                  ) : (
                    // Several units exist, so offer a dropdown limited to what is available.
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      Rooms
                      <select
                        value={quantity}
                        onChange={(e) => setQuantity(room, Number(e.target.value))}
                        style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', minWidth: '96px' }}
                      >
                        <option value={0}>None</option>
                        {Array.from({ length: available }, (_, i) => i + 1).map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>

                {quantity > 0 &&
                  units.map((unit, index) => (
                    <div
                      key={index}
                      style={{ background: '#f8fafc', borderRadius: '10px', padding: '12px', marginTop: '12px' }}
                    >
                      <p style={{ margin: '0 0 10px', fontWeight: 600 }}>
                        {room.name}
                        {quantity > 1 ? ` · room ${index + 1}` : ''}
                      </p>

                      <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                        <label style={{ display: 'grid', gap: '4px', fontSize: '14px' }}>
                          Adults
                          <input
                            type="number"
                            min={1}
                            max={room.capacity}
                            value={unit.adults}
                            onChange={(e) =>
                              updateUnit(room._id, index, { adults: Number(e.target.value) })
                            }
                            style={smallField}
                          />
                        </label>

                        <label style={{ display: 'grid', gap: '4px', fontSize: '14px' }}>
                          Children
                          <input
                            type="number"
                            min={0}
                            max={10}
                            value={unit.childrenAges.length}
                            onChange={(e) =>
                              setChildCount(room._id, index, Number(e.target.value))
                            }
                            style={smallField}
                          />
                        </label>
                      </div>

                      {unit.childrenAges.length > 0 && (
                        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', marginTop: '12px' }}>
                          {unit.childrenAges.map((age, childIndex) => (
                            <label key={childIndex} style={{ display: 'grid', gap: '4px', fontSize: '14px' }}>
                              Child {childIndex + 1} age
                              <select
                                value={age}
                                onChange={(e) =>
                                  setChildAge(room._id, index, childIndex, Number(e.target.value))
                                }
                                style={smallField}
                              >
                                {Array.from({ length: 18 }, (_, a) => a).map((a) => (
                                  <option key={a} value={a}>
                                    {a}
                                  </option>
                                ))}
                              </select>
                            </label>
                          ))}
                        </div>
                      )}

                      {!unitIsValid(unit, room.capacity) && (
                        <p style={{ color: '#991b1b', margin: '8px 0 0', fontSize: '14px' }}>
                          This room holds at most {room.capacity} guest(s), and it needs at least one adult.
                        </p>
                      )}
                    </div>
                  ))}
              </div>
            );
          })}

          <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <p style={{ margin: 0 }}>
                Estimated total: <strong>{total.toFixed(2)} EGP</strong>
              </p>
              {selected.length > 0 && !allValid && (
                <p style={{ margin: '4px 0 0', color: '#991b1b' }}>
                  Check the guests in each room before reviewing.
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={goToCheckout}
              disabled={!canReview}
              style={{ ...primary, opacity: canReview ? 1 : 0.5, cursor: canReview ? 'pointer' : 'not-allowed' }}
            >
              Review reservation
            </button>
          </div>
        </section>
      )}

      {hotel?.cancellationPolicy && (
        <section style={card}>
          <h2 style={{ marginTop: 0 }}>Cancellation policy</h2>
          <p style={{ margin: 0 }}>{hotel.cancellationPolicy}</p>
        </section>
      )}
    </main>
  );
}

export default function HotelBookingPage() {
  return (
    <Suspense fallback={<p style={{ padding: '32px' }}>Loading...</p>}>
      <BookingContent />
    </Suspense>
  );
}