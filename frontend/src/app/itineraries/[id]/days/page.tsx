"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  CityOption,
  cityLabel,
  fetchCityOptions,
  withCurrentCity,
} from "@/lib/cities";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

type ItineraryDay = {
  _id: string;
  dayNumber: number;
  date: string;
  city: string;
  notes?: string;
};

export default function DayManagementPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [days, setDays] = useState<ItineraryDay[]>([]);
  const [cityOptions, setCityOptions] = useState<CityOption[]>([]);
  const [city, setCity] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [draggedDayId, setDraggedDayId] = useState<string | null>(null);

  const loadDays = useCallback(async () => {
    try {
      setError("");

      const response = await fetch(
        `${API_URL}/itineraries/${id}`,
        { credentials: "include" }
      );

      if (!response.ok) {
        throw new Error("Could not load itinerary days.");
      }

      const data = await response.json();

      // Only offer cities in this itinerary's countries.
      const countries: string[] = data.countries?.length
        ? data.countries
        : data.country
          ? [data.country]
          : [];

      const options = await fetchCityOptions(API_URL, countries);

      setCityOptions(options);
      setCity((current) => current || options[0]?.name || "");
      setDays(data.days || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) loadDays();
  }, [id, loadDays]);

  // API_URL already ends in /api, so these paths must not start with /api.
  async function sendRequest(
    url: string,
    method: string,
    body?: unknown
  ) {
    const response = await fetch(`${API_URL}${url}`, {
      method,
      credentials: "include",
      headers: body
        ? { "Content-Type": "application/json" }
        : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const message = await response.text();
      throw new Error(message || "Request failed.");
    }

    return response.json();
  }

  async function addDay(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      await sendRequest(
        `/itineraries/${id}/days`,
        "POST",
        { city, notes }
      );

      setNotes("");
      await loadDays();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not add day."
      );
    } finally {
      setSaving(false);
    }
  }

  async function updateDay(day: ItineraryDay) {
    setSaving(true);
    setError("");

    try {
      await sendRequest(
        `/itineraries/${id}/days/${day._id}`,
        "PATCH",
        { city: day.city, notes: day.notes || "" }
      );

      await loadDays();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update day."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteDay(dayId: string) {
    if (!window.confirm("Are you sure you want to delete this day?")) {
      return;
    }

    setSaving(true);
    setError("");

    try {
      await sendRequest(
        `/itineraries/${id}/days/${dayId}`,
        "DELETE"
      );

      await loadDays();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not delete day."
      );
    } finally {
      setSaving(false);
    }
  }

  async function saveNewOrder(newDays: ItineraryDay[]) {
    const previousDays = [...days];

    setDays(newDays);
    setSaving(true);
    setError("");

    try {
      await sendRequest(
        `/itineraries/${id}/days/reorder`,
        "PATCH",
        { dayIds: newDays.map((day) => day._id) }
      );

      await loadDays();
    } catch (err) {
      setDays(previousDays);
      setError(
        err instanceof Error ? err.message : "Could not reorder days."
      );
    } finally {
      setSaving(false);
      setDraggedDayId(null);
    }
  }

  async function moveDay(index: number, direction: number) {
    const newDays = [...days];
    const targetIndex = index + direction;

    if (targetIndex < 0 || targetIndex >= newDays.length) {
      return;
    }

    [newDays[index], newDays[targetIndex]] = [
      newDays[targetIndex],
      newDays[index],
    ];

    await saveNewOrder(newDays);
  }

  function handleDrop(targetDayId: string) {
    if (!draggedDayId || draggedDayId === targetDayId || saving) {
      setDraggedDayId(null);
      return;
    }

    const newDays = [...days];
    const draggedIndex = newDays.findIndex(
      (day) => day._id === draggedDayId
    );
    const targetIndex = newDays.findIndex(
      (day) => day._id === targetDayId
    );

    if (draggedIndex === -1 || targetIndex === -1) {
      setDraggedDayId(null);
      return;
    }

    const [draggedDay] = newDays.splice(draggedIndex, 1);
    newDays.splice(targetIndex, 0, draggedDay);

    void saveNewOrder(newDays);
  }

  function changeDay(
    dayId: string,
    field: "city" | "notes",
    value: string
  ) {
    setDays((previous) =>
      previous.map((day) =>
        day._id === dayId ? { ...day, [field]: value } : day
      )
    );
  }

  function renderCityOptions(current: string) {
    return withCurrentCity(cityOptions, current).map((option) => (
      <option key={option.name} value={option.name}>
        {cityLabel(option)}
      </option>
    ));
  }

  if (loading) {
    return <main style={{ padding: "40px" }}>Loading days...</main>;
  }

  return (
    <main style={containerStyle}>
      <button onClick={() => router.push("/itineraries/itineraries")}>
        ← Back to Itineraries
      </button>

      <h1 style={{ fontSize: "28px", marginTop: "24px" }}>
        Manage Itinerary Days
      </h1>

      <p style={{ color: "#666" }}>
        Add, edit, delete, and reorder your itinerary days.
      </p>

      <p style={{ color: "#2563eb", fontSize: "14px" }}>
        Tip: Drag a day and drop it above or below another day to change
        the order.
      </p>

      {error && (
        <p style={{ color: "red", margin: "16px 0" }}>{error}</p>
      )}

      {saving && <p>Saving changes...</p>}

      <section style={sectionStyle}>
        <h2>Add a New Day</h2>

        {cityOptions.length === 0 ? (
          <p>
            No cities are available for this itinerary&apos;s countries. Check
            the countries on the itinerary.
          </p>
        ) : (
          <form onSubmit={addDay}>
            <label>City</label>
            <select
              value={city}
              onChange={(event) => setCity(event.target.value)}
              style={inputStyle}
            >
              {renderCityOptions(city)}
            </select>

            <label>Notes (optional)</label>
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              maxLength={1000}
              rows={3}
              style={inputStyle}
            />

            <button
              type="submit"
              disabled={saving || days.length >= 60 || !city}
            >
              {saving ? "Saving..." : "Add Day"}
            </button>

            {days.length >= 60 && (
              <p>You have reached the maximum of 60 days.</p>
            )}
          </form>
        )}
      </section>

      <section style={sectionStyle}>
        <h2>Existing Days ({days.length})</h2>

        {days.length === 0 ? (
          <p>No days have been added yet.</p>
        ) : (
          days.map((day, index) => (
            <article
              key={day._id}
              style={{
                ...dayStyle,
                opacity: draggedDayId === day._id ? 0.5 : 1,
                background:
                  draggedDayId === day._id ? "#f0f4ff" : "transparent",
              }}
              draggable={!saving}
              onDragStart={() => setDraggedDayId(day._id)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => handleDrop(day._id)}
              onDragEnd={() => setDraggedDayId(null)}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ cursor: "grab", fontSize: 22 }} title="Drag to reorder">
                  ⠿
                </span>
                <h3>Day {day.dayNumber} – {day.city}</h3>
              </div>

              <label>City</label>
              <select
                value={day.city}
                onChange={(event) =>
                  changeDay(day._id, "city", event.target.value)
                }
                style={inputStyle}
              >
                {renderCityOptions(day.city)}
              </select>

              <label>Notes</label>
              <textarea
                value={day.notes || ""}
                onChange={(event) =>
                  changeDay(day._id, "notes", event.target.value)
                }
                maxLength={1000}
                rows={3}
                style={inputStyle}
              />

              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => updateDay(day)}
                >
                  Save Changes
                </button>

                <button
                  type="button"
                  disabled={saving || index === 0}
                  onClick={() => moveDay(index, -1)}
                >
                  Move Up
                </button>

                <button
                  type="button"
                  disabled={saving || index === days.length - 1}
                  onClick={() => moveDay(index, 1)}
                >
                  Move Down
                </button>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => deleteDay(day._id)}
                >
                  Delete Day
                </button>
              </div>
            </article>
          ))
        )}
      </section>
    </main>
  );
}

const containerStyle: React.CSSProperties = {
  maxWidth: "800px",
  margin: "40px auto",
  padding: "24px",
};

const sectionStyle: React.CSSProperties = {
  marginTop: "30px",
  padding: "20px",
  border: "1px solid #ddd",
  borderRadius: "8px",
};

const dayStyle: React.CSSProperties = {
  padding: "20px",
  borderBottom: "1px solid #ddd",
  borderRadius: "8px",
  marginBottom: "8px",
};

const inputStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  padding: "10px",
  marginTop: "8px",
  marginBottom: "16px",
  border: "1px solid #ccc",
  borderRadius: "6px",
};