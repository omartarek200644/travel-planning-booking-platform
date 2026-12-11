

"use client";

import { useState } from "react";
import Link from "next/link";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

type PublicItinerary = {
  _id: string;
  title: string;
  description?: string;
  country: string;
  startDate: string;
  days?: {
    _id: string;
    city: string;
    dayNumber: number;
  }[];
};

export default function ExplorePage() {
  const [search, setSearch] = useState("");
  const [itineraries, setItineraries] = useState<PublicItinerary[]>([]);
  const [loading, setLoading] = useState(false);
  const [cloningId, setCloningId] = useState("");
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");
    setSearched(true);

    try {
      const response = await fetch(
        `${API_URL}/api/itineraries/public?search=${encodeURIComponent(search)}`,
        { credentials: "include" }
      );

      if (!response.ok) {
        throw new Error("Unable to search public itineraries.");
      }

      const data = await response.json();
      setItineraries(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed.");
      setItineraries([]);
    } finally {
      setLoading(false);
    }
  }

  async function cloneItinerary(id: string) {
    setCloningId(id);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API_URL}/api/itineraries/${id}/clone`,
        {
          method: "POST",
          credentials: "include",
        }
      );

      if (!response.ok) {
        const details = await response.text();
        throw new Error(details || "Unable to clone itinerary.");
      }

      setMessage("Itinerary cloned successfully! You can find it in My Itineraries.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Cloning failed."
      );
    } finally {
      setCloningId("");
    }
  }

  return (
    <main style={containerStyle}>
      <h1 style={{ fontSize: "32px", marginBottom: "10px" }}>
        Explore Public Itineraries
      </h1>

      <p style={{ color: "#666", marginBottom: "25px" }}>
        Discover travel plans shared by other travelers.
      </p>

      <form onSubmit={handleSearch} style={searchFormStyle}>
        <input
          type="text"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by destination, country, or title..."
          style={inputStyle}
        />
        <button type="submit" disabled={loading}>
          {loading ? "Searching..." : "Search"}
        </button>
      </form>

      {error && <p style={{ color: "red" }}>{error}</p>}
      {message && <p style={{ color: "green" }}>{message}</p>}
      {loading && <p>Loading itineraries...</p>}

      {!loading && searched && !error && itineraries.length === 0 && (
        <p>No public itineraries found. Try another search.</p>
      )}

      <section style={gridStyle}>
        {itineraries.map((trip) => (
          <article key={trip._id} style={cardStyle}>
            <h2 style={{ fontSize: "21px", marginBottom: "10px" }}>
              {trip.title}
            </h2>

            <p><strong>Country:</strong> {trip.country}</p>

            <p>
              <strong>Start Date:</strong>{" "}
              {trip.startDate
                ? new Date(trip.startDate).toLocaleDateString()
                : "Not specified"}
            </p>

            <p>
              <strong>Duration:</strong> {trip.days?.length || 0} days
            </p>

            {trip.description && (
              <p style={{ marginTop: "10px", color: "#666" }}>
                {trip.description}
              </p>
            )}

            {trip.days && trip.days.length > 0 && (
              <p style={{ marginTop: "10px" }}>
                <strong>Cities:</strong>{" "}
                {trip.days.map((day) => day.city).join(", ")}
              </p>
            )}

            <div style={{ display: "flex", gap: "16px", marginTop: "18px" }}>
              <Link href={`/itineraries/${trip._id}`} style={linkStyle}>
                View Itinerary
              </Link>

              <button
                type="button"
                disabled={cloningId === trip._id}
                onClick={() => cloneItinerary(trip._id)}
              >
                {cloningId === trip._id ? "Cloning..." : "Clone Itinerary"}
              </button>
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}

const containerStyle: React.CSSProperties = {
  maxWidth: "1100px",
  margin: "40px auto",
  padding: "24px",
};

const searchFormStyle: React.CSSProperties = {
  display: "flex",
  gap: "10px",
  marginBottom: "30px",
};

const inputStyle: React.CSSProperties = {
  flex: 1,
  padding: "12px",
  border: "1px solid #ccc",
  borderRadius: "6px",
};

const gridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
  gap: "20px",
};

const cardStyle: React.CSSProperties = {
  padding: "20px",
  border: "1px solid #ddd",
  borderRadius: "8px",
};

const linkStyle: React.CSSProperties = {
  color: "#2563eb",
  textDecoration: "underline",
};
