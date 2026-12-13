'use client';

import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { apiFetch } from '@/lib/api';
import { useConfirm } from '@/components/confirm-dialog';

const ROOM_TYPES = ['Single', 'Double', 'Twin', 'Triple', 'Family', 'Suite'];

type Room = {
  _id: string;
  roomNumber?: string;
  name: string;
  roomType?: string;
  beds?: number;
  capacity: number;
  pricePerNight: number;
  totalUnits: number;
  isActive?: boolean;
};

type AvailabilityRow = {
  roomId: string;
  roomName: string;
  status: string;
};

const emptyForm = {
  roomNumber: '',
  name: '',
  roomType: 'Double',
  beds: 1,
  capacity: 1,
  pricePerNight: 0,
  totalUnits: 1,
};

const card: React.CSSProperties = {
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: '12px',
  padding: '24px',
  marginBottom: '24px',
  color: '#111827',
};

const input: React.CSSProperties = {
  width: '100%',
  padding: '10px',
  border: '1px solid #cbd5e1',
  borderRadius: '8px',
  background: '#ffffff',
  color: '#111827',
  boxSizing: 'border-box',
};

const button: React.CSSProperties = {
  padding: '10px 16px',
  background: '#2563eb',
  color: '#ffffff',
  border: 'none',
  borderRadius: '8px',
  cursor: 'pointer',
  marginRight: '8px',
};

const dangerButton: React.CSSProperties = { ...button, background: '#dc2626' };

function roomLabel(room: Room) {
  return room.roomNumber ? `Room ${room.roomNumber} · ${room.name}` : room.name;
}

export default function RoomsPanel({ hotelId }: { hotelId: string }) {
  const { confirm, dialog } = useConfirm();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [statusRows, setStatusRows] = useState<AvailabilityRow[] | null>(null);

  const fetchRooms = useCallback(async () => {
    const data = await apiFetch<Room[]>(`/hotels/${hotelId}/rooms/manage`);
    setRooms(Array.isArray(data) ? data : []);
  }, [hotelId]);

  // Runs one action, shows its result, and refreshes the room list.
  async function run(action: () => Promise<void>, okText?: string) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      await fetchRooms();
      if (okText) setMessage({ type: 'ok', text: okText });
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Something went wrong',
      });
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    fetchRooms().catch((err) =>
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not load rooms',
      }),
    );
  }, [fetchRooms]);

  function validDates() {
    return (
      startDate !== '' &&
      endDate !== '' &&
      new Date(endDate) > new Date(startDate)
    );
  }

  function saveRoom(event: FormEvent) {
    event.preventDefault();

    if (
      !form.roomNumber.trim() ||
      !form.name.trim() ||
      form.beds < 1 ||
      form.capacity < 1 ||
      form.pricePerNight < 0 ||
      form.totalUnits < 0
    ) {
      setMessage({
        type: 'error',
        text: 'Check the room number, name, beds, capacity, price and units.',
      });
      return;
    }

    const body = JSON.stringify({
      ...form,
      roomNumber: form.roomNumber.trim(),
      name: form.name.trim(),
    });

    run(async () => {
      if (editingId) {
        await apiFetch(`/hotels/${hotelId}/rooms/${editingId}`, { method: 'PATCH', body });
      } else {
        await apiFetch(`/hotels/${hotelId}/rooms`, { method: 'POST', body });
      }
      setForm(emptyForm);
      setEditingId(null);
    }, editingId ? 'Room updated.' : 'Room created.');
  }

  function startEdit(room: Room) {
    setEditingId(room._id);
    setForm({
      roomNumber: room.roomNumber ?? '',
      name: room.name,
      roomType: room.roomType ?? 'Double',
      beds: room.beds ?? 1,
      capacity: room.capacity,
      pricePerNight: room.pricePerNight,
      totalUnits: room.totalUnits,
    });
  }

  async function deleteRoom(room: Room) {
    const ok = await confirm({
      message: `Delete ${roomLabel(room)}?`,
      details: ['Its availability will be removed too.'],
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;

    run(async () => {
      await apiFetch(`/hotels/${hotelId}/rooms/${room._id}`, { method: 'DELETE' });
      if (editingId === room._id) {
        setEditingId(null);
        setForm(emptyForm);
      }
      if (selectedRoomId === room._id) setSelectedRoomId('');
    }, 'Room deleted.');
  }

  function openDates(event: FormEvent) {
    event.preventDefault();

    if (!selectedRoomId) {
      setMessage({ type: 'error', text: 'Pick a room first.' });
      return;
    }
    if (!validDates()) {
      setMessage({ type: 'error', text: 'End date must be after start date.' });
      return;
    }

    run(async () => {
      await apiFetch(`/hotels/${hotelId}/rooms/${selectedRoomId}/availability`, {
        method: 'POST',
        body: JSON.stringify({ startDate, endDate }),
      });
    }, 'Dates opened for this room.');
  }

  async function checkStatus() {
    if (!validDates()) {
      setMessage({ type: 'error', text: 'End date must be after start date.' });
      return;
    }

    setBusy(true);
    setMessage(null);
    try {
      const query = new URLSearchParams({ startDate, endDate });
      const data = await apiFetch<{ rooms: AvailabilityRow[] }>(
        `/hotels/${hotelId}/availability?${query.toString()}`,
      );
      setStatusRows(data.rooms);
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not load status',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {dialog}
      <section style={card}>
        <h2 style={{ marginTop: 0 }}>{editingId ? 'Edit room' : 'Add a room'}</h2>

        <form onSubmit={saveRoom} style={{ display: 'grid', gap: '12px', maxWidth: '480px' }}>
          <label>
            Room number
            <input
              style={input}
              value={form.roomNumber}
              maxLength={20}
              onChange={(e) => setForm({ ...form, roomNumber: e.target.value })}
              placeholder="e.g. 101"
              required
            />
          </label>
          <label>
            Room name
            <input
              style={input}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </label>
          <label>
            Room type
            <select
              style={input}
              value={form.roomType}
              onChange={(e) => setForm({ ...form, roomType: e.target.value })}
            >
              {ROOM_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>
          <label>
            Beds
            <input
              style={input}
              type="number"
              min={1}
              value={form.beds}
              onChange={(e) => setForm({ ...form, beds: Number(e.target.value) })}
              required
            />
          </label>
          <label>
            Capacity (guests)
            <input
              style={input}
              type="number"
              min={1}
              value={form.capacity}
              onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
              required
            />
          </label>
          <label>
            Price per night (EGP)
            <input
              style={input}
              type="number"
              min={0}
              step="0.01"
              value={form.pricePerNight}
              onChange={(e) => setForm({ ...form, pricePerNight: Number(e.target.value) })}
              required
            />
          </label>
          <label>
            Units of this room
            <input
              style={input}
              type="number"
              min={0}
              value={form.totalUnits}
              onChange={(e) => setForm({ ...form, totalUnits: Number(e.target.value) })}
              required
            />
          </label>
          <div>
            <button type="submit" disabled={busy} style={button}>
              {editingId ? 'Save changes' : 'Create room'}
            </button>
            {editingId && (
              <button
                type="button"
                disabled={busy}
                style={{ ...button, background: '#475569' }}
                onClick={() => {
                  setEditingId(null);
                  setForm(emptyForm);
                }}
              >
                Cancel edit
              </button>
            )}
          </div>
        </form>
      </section>

      <section style={card}>
        <h2 style={{ marginTop: 0 }}>Your rooms</h2>

        {rooms.length === 0 ? (
          <p>No rooms yet. Create one above.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr>
                  {['Number', 'Room', 'Type', 'Beds', 'Capacity', 'Price / night', 'Units', 'Actions'].map((h) => (
                    <th key={h} style={{ padding: '10px', background: '#f1f5f9' }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rooms.map((room) => (
                  <tr key={room._id} style={{ borderTop: '1px solid #e2e8f0' }}>
                    <td style={{ padding: '10px', fontWeight: 600 }}>{room.roomNumber || '—'}</td>
                    <td style={{ padding: '10px' }}>{room.name}</td>
                    <td style={{ padding: '10px' }}>{room.roomType || '—'}</td>
                    <td style={{ padding: '10px' }}>{room.beds ?? '—'}</td>
                    <td style={{ padding: '10px' }}>{room.capacity}</td>
                    <td style={{ padding: '10px' }}>{room.pricePerNight} EGP</td>
                    <td style={{ padding: '10px' }}>{room.totalUnits}</td>
                    <td style={{ padding: '10px' }}>
                      <button type="button" disabled={busy} style={button} onClick={() => startEdit(room)}>
                        Edit
                      </button>
                      <button type="button" disabled={busy} style={dangerButton} onClick={() => deleteRoom(room)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section style={card}>
        <h2 style={{ marginTop: 0 }}>Open dates and check availability</h2>

        <form onSubmit={openDates} style={{ display: 'grid', gap: '12px', maxWidth: '480px' }}>
          <label>
            Room
            <select
              style={input}
              value={selectedRoomId}
              onChange={(e) => setSelectedRoomId(e.target.value)}
              required
            >
              <option value="">Choose a room</option>
              {rooms.map((room) => (
                <option key={room._id} value={room._id}>
                  {roomLabel(room)}
                </option>
              ))}
            </select>
          </label>
          <label>
            From
            <input style={input} type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
          </label>
          <label>
            To (checkout day)
            <input style={input} type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
          </label>
          <div>
            <button type="submit" disabled={busy} style={button}>
              Open these dates for the room
            </button>
            <button type="button" disabled={busy} style={{ ...button, background: '#475569' }} onClick={checkStatus}>
              Check status for all rooms
            </button>
          </div>
        </form>

        {statusRows && (
          <div style={{ marginTop: '20px' }}>
            {statusRows.length === 0 ? (
              <p>No rooms to show.</p>
            ) : (
              statusRows.map((row) => (
                <p key={row.roomId}>
                  <strong>{row.roomName}</strong>: {row.status}
                </p>
              ))
            )}
          </div>
        )}
      </section>

      {message && (
        <p
          role={message.type === 'error' ? 'alert' : 'status'}
          style={{
            background: message.type === 'error' ? '#fee2e2' : '#dcfce7',
            color: message.type === 'error' ? '#991b1b' : '#166534',
            padding: '12px',
            borderRadius: '8px',
          }}
        >
          {message.text}
        </p>
      )}
    </>
  );
}