'use client';

import Link from 'next/link';
import { useAuth } from '../../../lib/auth-context';
import { RouteGuard } from '../../../lib/route-guards';
import { useState, useRef } from 'react';
import type { FormEvent } from 'react';

type Hotel = {
  _id: string;
  name: string;
  city: string;
  country: string;
  description?: string;
  checkInTime?: string;
  checkOutTime?: string;
  cancellationPolicy?: string;
};

type Room = {
  _id: string;
  name: string;
  capacity: number;
  pricePerNight: number;
  totalUnits: number;
  isActive?: boolean;
};

type Availability = {
  roomId: string;
  roomName: string;
  status: string;
  reservationReference?: string | null;
};

type Reservation = {
  _id: string;
  bookingReference: string;
  checkInDate: string;
  checkOutDate: string;
  guests: number;
  totalPrice: number;
  status: string;
};

const cardStyle = {
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: '12px',
  padding: '24px',
  marginBottom: '24px',
};

const inputStyle = {
  width: '100%',
  padding: '12px',
  border: '1px solid #cbd5e1',
  borderRadius: '8px',
  background: '#ffffff',
  color: '#111827',
  boxSizing: 'border-box' as const,
};

const buttonStyle = {
  padding: '12px 20px',
  background: '#2563eb',
  color: '#ffffff',
  border: 'none',
  borderRadius: '8px',
  cursor: 'pointer',
};

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

  if (!apiUrl) {
    throw new Error('API URL is not configured.');
  }

  const base = apiUrl.replace(/\/+$/, '');

  const apiBase = base.endsWith('/api')
    ? base
    : `${base}/api`;

  const response = await fetch(`${apiBase}${path}`, {
    ...options,
    credentials: 'include',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (response.status === 401) {
    throw new Error('Please sign in as a hotel moderator.');
  }

  if (response.status === 403) {
    throw new Error(
      'You can only manage your assigned hotel.',
    );
  }

  if (!response.ok) {
    const error = await response.json().catch(() => null);

    throw new Error(
      Array.isArray(error?.message)
        ? error.message.join(', ')
        : error?.message || 'Unable to complete request.',
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}

const emptyRoom = {
  name: '',
  capacity: 1,
  pricePerNight: 0,
  totalUnits: 1,
};

function HotelModeratorContent() {
  const [hotelId, setHotelId] = useState('');
  const [hotel, setHotel] = useState<Hotel | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);

  const [availability, setAvailability] =
    useState<Availability[]>([]);

  const [reservations, setReservations] =
    useState<Reservation[]>([]);

  const [tab, setTab] = useState('profile');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [profile, setProfile] = useState({
    name: '',
    city: '',
    country: '',
    description: '',
  });

  const [policies, setPolicies] = useState({
    checkInTime: '15:00',
    checkOutTime: '12:00',
    cancellationPolicy: '',
  });

  const [roomForm, setRoomForm] =
    useState(emptyRoom);

  const [editingRoom, setEditingRoom] =
    useState('');

  const [roomId, setRoomId] =
    useState('');

  const [availabilityId, setAvailabilityId] =
    useState('');

  const [startDate, setStartDate] =
    useState('');

  const [endDate, setEndDate] =
    useState('');

  const [reservationFilter, setReservationFilter] =
    useState('all');

  const actionLock = useRef(false);

  const id = encodeURIComponent(hotel?._id || '');

  async function runAction(
    action: () => Promise<void>,
    message = '',
  ) {
    if (actionLock.current) return;

    actionLock.current = true;
    setBusy(true);
    setError('');
    setSuccess('');

    try {
      await action();

      if (message) {
        setSuccess(message);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong.',
      );
    } finally {
      setBusy(false);
      actionLock.current = false;
    }
  }

  function applyHotel(data: Hotel) {
    setHotel(data);
    setHotelId(data._id);

    setProfile({
      name: data.name,
      city: data.city,
      country: data.country,
      description: data.description || '',
    });

    setPolicies({
      checkInTime: data.checkInTime || '15:00',
      checkOutTime: data.checkOutTime || '12:00',
      cancellationPolicy:
        data.cancellationPolicy || '',
    });
  }

  function validateDates() {
    if (
      !startDate ||
      !endDate ||
      !Number.isFinite(new Date(startDate).getTime()) ||
      !Number.isFinite(new Date(endDate).getTime()) ||
      new Date(endDate) <= new Date(startDate)
    ) {
      throw new Error(
        'End date must be after start date.',
      );
    }
  }

  async function loadHotel(event: FormEvent) {
    event.preventDefault();

    await runAction(async () => {
      setHotel(null);
      setRooms([]);
      setReservations([]);
      setAvailability([]);
      setEditingRoom('');
      setRoomId('');
      setAvailabilityId('');
      setRoomForm(emptyRoom);

      const selectedId = hotelId.trim();

      if (!/^[a-fA-F0-9]{24}$/.test(selectedId)) {
        throw new Error('Enter a valid hotel ID.');
      }

      const encodedId = encodeURIComponent(selectedId);

      const data = await apiRequest<Hotel>(
        `/hotels/${encodedId}`,
      );

      const bookingData =
        await apiRequest<Reservation[]>(
          `/hotels/${encodedId}/reservations`,
        );

      if (!Array.isArray(bookingData)) {
        throw new Error(
          'Unexpected reservations response.',
        );
      }

      applyHotel(data);
      setReservations(bookingData);
      setTab('profile');
    }, 'Hotel loaded successfully.');
  }

  async function saveProfile(event: FormEvent) {
    event.preventDefault();

    await runAction(async () => {
      const data = await apiRequest<Hotel>(
        hotel ? `/hotels/${id}` : '/hotels',
        {
          method: hotel ? 'PATCH' : 'POST',
          body: JSON.stringify(profile),
        },
      );

      applyHotel(data);
    }, 'Hotel profile saved successfully.');
  }

  async function savePolicies(event: FormEvent) {
    event.preventDefault();

    if (!hotel) return;

    await runAction(async () => {
      const data = await apiRequest<Hotel>(
        `/hotels/${id}/policies`,
        {
          method: 'PUT',
          body: JSON.stringify(policies),
        },
      );

      applyHotel(data);
    }, 'Hotel policies updated successfully.');
  }

  async function loadRooms() {
    if (!hotel) return;

    await runAction(async () => {
      validateDates();

      const query = new URLSearchParams({
        startDate,
        endDate,
      });

      const data = await apiRequest<{
        rooms: Availability[];
      }>(
        `/hotels/${id}/availability?${query.toString()}`,
      );

      setAvailability(data.rooms);
    });
  }

  async function saveRoom(event: FormEvent) {
    event.preventDefault();

    if (!hotel) return;

    await runAction(async () => {
      if (
        !roomForm.name.trim() ||
        !Number.isInteger(roomForm.capacity) ||
        roomForm.capacity < 1 ||
        !Number.isFinite(roomForm.pricePerNight) ||
        roomForm.pricePerNight < 0 ||
        !Number.isInteger(roomForm.totalUnits) ||
        roomForm.totalUnits < 0
      ) {
        throw new Error('Invalid room information.');
      }

      if (
        editingRoom &&
        !/^[a-fA-F0-9]{24}$/.test(editingRoom)
      ) {
        throw new Error('Invalid room ID.');
      }

      const data = await apiRequest<Room>(
        editingRoom
          ? `/hotels/${id}/rooms/${encodeURIComponent(editingRoom)}`
          : `/hotels/${id}/rooms`,
        {
          method: editingRoom ? 'PATCH' : 'POST',
          body: JSON.stringify(roomForm),
        },
      );

      setRooms((previous) => [
        ...previous.filter(
          (room) => room._id !== data._id,
        ),
        data,
      ]);

      setRoomId(data._id);
      setRoomForm(emptyRoom);
      setEditingRoom('');
    }, 'Room saved successfully.');
  }

  async function deleteRoom(targetRoomId: string) {
    if (!hotel) return;

    if (
      !/^[a-fA-F0-9]{24}$/.test(targetRoomId)
    ) {
      setError('Enter a valid room ID.');
      return;
    }

    if (
      !window.confirm(
        'Are you sure you want to delete this room?',
      )
    ) {
      return;
    }

    await runAction(async () => {
      await apiRequest(
        `/hotels/${id}/rooms/${encodeURIComponent(targetRoomId)}`,
        {
          method: 'DELETE',
        },
      );

      setRooms((previous) =>
        previous.filter(
          (room) => room._id !== targetRoomId,
        ),
      );

      setAvailability((previous) =>
        previous.filter(
          (room) => room.roomId !== targetRoomId,
        ),
      );

      setEditingRoom('');
      setRoomForm(emptyRoom);
      setRoomId('');
      setAvailabilityId('');
    }, 'Room deleted successfully.');
  }

  async function saveAvailability(event: FormEvent) {
    event.preventDefault();

    if (!hotel) return;

    await runAction(async () => {
      validateDates();

      if (!/^[a-fA-F0-9]{24}$/.test(roomId)) {
        throw new Error('Enter a valid room ID.');
      }

      if (
        availabilityId &&
        !/^[a-fA-F0-9]{24}$/.test(availabilityId)
      ) {
        throw new Error('Invalid availability ID.');
      }

      const path =
        `/hotels/${id}/rooms/` +
        `${encodeURIComponent(roomId)}/availability`;

      const data = await apiRequest<{ _id?: string }>(
        availabilityId
          ? `${path}/${encodeURIComponent(availabilityId)}`
          : path,
        {
          method: availabilityId ? 'PATCH' : 'POST',
          body: JSON.stringify({
            startDate,
            endDate,
          }),
        },
      );

      if (data?._id) {
        setAvailabilityId(data._id);
      }

      setAvailability([]);
    }, 'Room availability saved successfully.');
  }

  async function deleteAvailability() {
    if (!hotel) return;

    if (
      !/^[a-fA-F0-9]{24}$/.test(roomId) ||
      !/^[a-fA-F0-9]{24}$/.test(availabilityId)
    ) {
      setError(
        'Valid room and availability IDs are required.',
      );
      return;
    }

    if (
      !window.confirm(
        'Delete this availability record?',
      )
    ) {
      return;
    }

    await runAction(async () => {
      await apiRequest(
        `/hotels/${id}/rooms/${encodeURIComponent(roomId)}/availability/${encodeURIComponent(availabilityId)}`,
        {
          method: 'DELETE',
        },
      );

      setAvailabilityId('');
      setAvailability([]);
    }, 'Availability record deleted successfully.');
  }

  async function loadReservations() {
    if (!hotel) return;

    await runAction(async () => {
      const data = await apiRequest<Reservation[]>(
        `/hotels/${id}/reservations`,
      );

      if (!Array.isArray(data)) {
        throw new Error(
          'Unexpected reservations response.',
        );
      }

      setReservations(data);
    });
  }

  const filteredReservations =
    reservations.filter(
      (reservation) =>
        reservationFilter === 'all' ||
        reservation.status.toLowerCase() ===
          reservationFilter,
    );

  const tabs = [
    { id: 'profile', label: 'Hotel Profile' },
    { id: 'rooms', label: 'Room Management' },
    { id: 'availability', label: 'Availability' },
    { id: 'policies', label: 'Hotel Policies' },
    { id: 'reservations', label: 'Reservations' },
  ];

  return (
    <main
      style={{
        maxWidth: '1200px',
        margin: '0 auto',
        padding: '32px 20px',
        color: '#111827',
      }}
    >
      <Link href="/hotels">
        Back to Hotels
      </Link>

      <h1
        style={{
          fontSize: '34px',
          fontWeight: 700,
        }}
      >
        Hotel Moderator Dashboard
      </h1>

      <p style={{ color: '#64748b' }}>
        Manage your assigned hotel, rooms,
        availability, policies and reservations.
      </p>

      <section style={cardStyle}>
        <h2>Open Your Assigned Hotel</h2>

        <form
          onSubmit={loadHotel}
          style={{
            display: 'grid',
            gap: '12px',
          }}
        >
          <label>
            Hotel ID

            <input
              value={hotelId}
              onChange={(event) =>
                setHotelId(event.target.value)
              }
              placeholder="Enter assigned hotel ID"
              style={inputStyle}
              required
              disabled={busy}
            />
          </label>

          <button
            type="submit"
            disabled={busy}
            style={buttonStyle}
          >
            Load Hotel
          </button>
        </form>

        {hotel && (
          <p style={{ color: '#15803d' }}>
            Managing: {hotel.name}
          </p>
        )}

        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setHotel(null);
            setHotelId('');
            setRooms([]);
            setReservations([]);
            setAvailability([]);
            setRoomId('');
            setAvailabilityId('');
            setEditingRoom('');
            setRoomForm(emptyRoom);
            setError('');
            setSuccess('');
            setProfile({
              name: '',
              city: '',
              country: '',
              description: '',
            });
            setPolicies({
              checkInTime: '15:00',
              checkOutTime: '12:00',
              cancellationPolicy: '',
            });
            setTab('profile');
          }}
          style={{
            ...buttonStyle,
            background: '#475569',
            marginTop: '12px',
          }}
        >
          New Hotel
        </button>
      </section>

      {error && (
        <p
          role="alert"
          style={{
            background: '#fee2e2',
            color: '#991b1b',
            padding: '16px',
            borderRadius: '8px',
          }}
        >
          {error}
        </p>
      )}

      {success && (
        <p
          role="status"
          style={{
            background: '#dcfce7',
            color: '#166534',
            padding: '16px',
            borderRadius: '8px',
          }}
        >
          {success}
        </p>
      )}

      {busy && (
        <p role="status">Processing request...</p>
      )}

      <nav
        style={{
          display: 'flex',
          gap: '10px',
          flexWrap: 'wrap',
          marginBottom: '24px',
        }}
      >
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            disabled={
              busy ||
              (!hotel && item.id !== 'profile')
            }
            onClick={() => {
              setTab(item.id);
              setError('');
              setSuccess('');
            }}
            style={{
              ...buttonStyle,
              background:
                tab === item.id
                  ? '#2563eb'
                  : '#64748b',
            }}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {tab === 'profile' && (
        <section style={cardStyle}>
          <h2>
            {hotel
              ? 'Edit Hotel Profile'
              : 'Create Hotel Profile'}
          </h2>

          <form
            onSubmit={saveProfile}
            style={{
              display: 'grid',
              gap: '16px',
            }}
          >
            <label>
              Hotel name

              <input
                value={profile.name}
                onChange={(event) =>
                  setProfile({
                    ...profile,
                    name: event.target.value,
                  })
                }
                minLength={2}
                required
                style={inputStyle}
              />
            </label>

            <label>
              City

              <input
                value={profile.city}
                onChange={(event) =>
                  setProfile({
                    ...profile,
                    city: event.target.value,
                  })
                }
                required
                style={inputStyle}
              />
            </label>

            <label>
              Country

              <input
                value={profile.country}
                onChange={(event) =>
                  setProfile({
                    ...profile,
                    country: event.target.value,
                  })
                }
                required
                style={inputStyle}
              />
            </label>

            <label>
              Description

              <textarea
                value={profile.description}
                onChange={(event) =>
                  setProfile({
                    ...profile,
                    description: event.target.value,
                  })
                }
                rows={5}
                style={inputStyle}
              />
            </label>

            <button
              type="submit"
              disabled={busy}
              style={buttonStyle}
            >
              Save Hotel Profile
            </button>
          </form>
        </section>
      )}

      {hotel && tab === 'rooms' && (
        <section style={cardStyle}>
          <h2>Room Management</h2>

          <p>
            Leave room ID empty to create a room.
            Enter an existing room ID to update it.
          </p>

          <form
            onSubmit={saveRoom}
            style={{
              display: 'grid',
              gap: '16px',
            }}
          >
            <label>
              Existing room ID (optional)

              <input
                value={editingRoom}
                onChange={(event) =>
                  setEditingRoom(event.target.value)
                }
                style={inputStyle}
              />
            </label>

            <label>
              Room name

              <input
                value={roomForm.name}
                onChange={(event) =>
                  setRoomForm({
                    ...roomForm,
                    name: event.target.value,
                  })
                }
                required
                style={inputStyle}
              />
            </label>

            <label>
              Capacity

              <input
                type="number"
                min={1}
                step={1}
                value={roomForm.capacity}
                onChange={(event) =>
                  setRoomForm({
                    ...roomForm,
                    capacity: Number(event.target.value),
                  })
                }
                required
                style={inputStyle}
              />
            </label>

            <label>
              Price per night

              <input
                type="number"
                min={0}
                step="0.01"
                value={roomForm.pricePerNight}
                onChange={(event) =>
                  setRoomForm({
                    ...roomForm,
                    pricePerNight: Number(
                      event.target.value,
                    ),
                  })
                }
                required
                style={inputStyle}
              />
            </label>

            <label>
              Total room units

              <input
                type="number"
                min={0}
                step={1}
                value={roomForm.totalUnits}
                onChange={(event) =>
                  setRoomForm({
                    ...roomForm,
                    totalUnits: Number(
                      event.target.value,
                    ),
                  })
                }
                required
                style={inputStyle}
              />
            </label>

            <button
              type="submit"
              disabled={busy}
              style={buttonStyle}
            >
              {editingRoom
                ? 'Update Room'
                : 'Create Room'}
            </button>

            {editingRoom && (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  deleteRoom(editingRoom)
                }
                style={{
                  ...buttonStyle,
                  background: '#dc2626',
                }}
              >
                Delete Room
              </button>
            )}
          </form>

          <h3>Rooms saved in this session</h3>

          {rooms.length === 0 && (
            <p>No rooms saved in this session.</p>
          )}

          {rooms.map((room) => (
            <article
              key={room._id}
              style={cardStyle}
            >
              <h3>{room.name}</h3>

              <p>Room ID: {room._id}</p>

              <p>Capacity: {room.capacity}</p>

              <p>
                Price per night: {room.pricePerNight}
              </p>

              <p>Total units: {room.totalUnits}</p>

              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setEditingRoom(room._id);
                  setRoomForm({
                    name: room.name,
                    capacity: room.capacity,
                    pricePerNight: room.pricePerNight,
                    totalUnits: room.totalUnits,
                  });
                }}
                style={buttonStyle}
              >
                Edit
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => deleteRoom(room._id)}
                style={{
                  ...buttonStyle,
                  background: '#dc2626',
                  marginLeft: '12px',
                }}
              >
                Delete
              </button>
            </article>
          ))}
        </section>
      )}

      {hotel && tab === 'availability' && (
        <section style={cardStyle}>
          <h2>Room Availability Management</h2>

          <form
            onSubmit={saveAvailability}
            style={{
              display: 'grid',
              gap: '16px',
            }}
          >
            <label>
              Room ID

              <input
                value={roomId}
                onChange={(event) =>
                  setRoomId(event.target.value)
                }
                required
                style={inputStyle}
              />
            </label>

            <label>
              Availability ID (optional for creation)

              <input
                value={availabilityId}
                onChange={(event) =>
                  setAvailabilityId(
                    event.target.value,
                  )
                }
                style={inputStyle}
              />
            </label>

            <label>
              Start date

              <input
                type="date"
                value={startDate}
                onChange={(event) =>
                  setStartDate(event.target.value)
                }
                required
                style={inputStyle}
              />
            </label>

            <label>
              End date

              <input
                type="date"
                value={endDate}
                onChange={(event) =>
                  setEndDate(event.target.value)
                }
                required
                style={inputStyle}
              />
            </label>

            <button
              type="submit"
              disabled={busy}
              style={buttonStyle}
            >
              {availabilityId
                ? 'Update Availability'
                : 'Create Availability'}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={deleteAvailability}
              style={{
                ...buttonStyle,
                background: '#dc2626',
              }}
            >
              Delete Availability
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => setAvailabilityId('')}
              style={{
                ...buttonStyle,
                background: '#475569',
              }}
            >
              New Availability Record
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={loadRooms}
              style={buttonStyle}
            >
              View Hotel Availability
            </button>
          </form>

          <h3>Availability Overview</h3>

          {availability.length === 0 && (
            <p>No availability results displayed.</p>
          )}

          {availability.map((room) => (
            <article
              key={room.roomId}
              style={cardStyle}
            >
              <h3>{room.roomName}</h3>

              <p>Room ID: {room.roomId}</p>

              <strong>{room.status}</strong>

              <p>
                Reservation reference:{' '}
                {room.reservationReference || 'None'}
              </p>

              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setRoomId(room.roomId);
                  setAvailabilityId('');
                }}
                style={buttonStyle}
              >
                Select Room
              </button>
            </article>
          ))}
        </section>
      )}

      {hotel && tab === 'policies' && (
        <section style={cardStyle}>
          <h2>Hotel Policies</h2>

          <form
            onSubmit={savePolicies}
            style={{
              display: 'grid',
              gap: '16px',
            }}
          >
            <label>
              Check-in time

              <input
                type="time"
                value={policies.checkInTime}
                onChange={(event) =>
                  setPolicies({
                    ...policies,
                    checkInTime: event.target.value,
                  })
                }
                required
                style={inputStyle}
              />
            </label>

            <label>
              Check-out time

              <input
                type="time"
                value={policies.checkOutTime}
                onChange={(event) =>
                  setPolicies({
                    ...policies,
                    checkOutTime: event.target.value,
                  })
                }
                required
                style={inputStyle}
              />
            </label>

            <label>
              Cancellation policy

              <textarea
                value={policies.cancellationPolicy}
                onChange={(event) =>
                  setPolicies({
                    ...policies,
                    cancellationPolicy:
                      event.target.value,
                  })
                }
                rows={6}
                style={inputStyle}
              />
            </label>

            <button
              type="submit"
              disabled={busy}
              style={buttonStyle}
            >
              Save Policies
            </button>
          </form>
        </section>
      )}

      {hotel && tab === 'reservations' && (
        <section style={cardStyle}>
          <h2>Hotel Reservations</h2>

          <p>
            Total reservations: {reservations.length}
          </p>

          <p>
            Confirmed:{' '}
            {
              reservations.filter(
                (reservation) =>
                  reservation.status.toLowerCase() ===
                  'confirmed',
              ).length
            }
          </p>

          <p>
            Pending:{' '}
            {
              reservations.filter(
                (reservation) =>
                  reservation.status.toLowerCase() ===
                  'pending',
              ).length
            }
          </p>

          <label>
            Filter reservations

            <select
              value={reservationFilter}
              onChange={(event) =>
                setReservationFilter(event.target.value)
              }
              style={inputStyle}
            >
              <option value="all">All reservations</option>
              <option value="confirmed">Confirmed</option>
              <option value="pending">Pending</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </label>

          <button
            type="button"
            disabled={busy}
            onClick={loadReservations}
            style={{
              ...buttonStyle,
              marginTop: '16px',
            }}
          >
            Refresh Reservations
          </button>

          {filteredReservations.length === 0 && (
            <p>No matching reservations.</p>
          )}

          <div
            style={{
              overflowX: 'auto',
              marginTop: '24px',
            }}
          >
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                textAlign: 'left',
              }}
            >
              <thead>
                <tr>
                  {[
                    'Reference',
                    'Check-in',
                    'Check-out',
                    'Guests',
                    'Total',
                    'Status',
                  ].map((heading) => (
                    <th
                      key={heading}
                      style={{
                        padding: '12px',
                        background: '#f1f5f9',
                      }}
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {filteredReservations.map(
                  (reservation) => (
                    <tr key={reservation._id}>
                      <td style={{ padding: '12px' }}>
                        {reservation.bookingReference}
                      </td>

                      <td style={{ padding: '12px' }}>
                        {new Date(
                          reservation.checkInDate,
                        ).toLocaleDateString('en-GB', {
                          timeZone: 'UTC',
                        })}
                      </td>

                      <td style={{ padding: '12px' }}>
                        {new Date(
                          reservation.checkOutDate,
                        ).toLocaleDateString('en-GB', {
                          timeZone: 'UTC',
                        })}
                      </td>

                      <td style={{ padding: '12px' }}>
                        {reservation.guests}
                      </td>

                      <td style={{ padding: '12px' }}>
                        {reservation.totalPrice}
                      </td>

                      <td
                        style={{
                          padding: '12px',
                          fontWeight: 600,
                          textTransform: 'capitalize',
                        }}
                      >
                        {reservation.status}
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}

function ModeratorAccess() {
  const { user, loading } = useAuth();

  if (loading || !user) return null;

  const role = user.role.toLowerCase().replace(/[\s_-]/g, '');

  if (role !== 'hotelmoderator') {
    return (
      <main style={{ maxWidth: '800px', margin: '32px auto', padding: '20px' }}>
        <section style={cardStyle}>
          <h1>Access denied</h1>
          <p>Only hotel moderators can access this dashboard.</p>
          <Link href="/hotels">Back to Hotels</Link>
        </section>
      </main>
    );
  }

  return <HotelModeratorContent key={user.id} />;
}

export default function HotelModeratorPage() {
  return (
    <RouteGuard requireAuth>
      <ModeratorAccess />
    </RouteGuard>
  );
}
