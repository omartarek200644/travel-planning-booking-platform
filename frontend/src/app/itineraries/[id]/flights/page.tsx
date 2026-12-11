"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

type Airport = {
  _id: string;
  name: string;
  iataCode: string;
  city: string;
  country?: string;
};

type ItineraryDay = {
  _id: string;
  dayNumber: number;
  date: string;
  city: string;
};

type Itinerary = {
  title: string;
  startDate: string;
  days: ItineraryDay[];
};

type TripType = "ONE_WAY" | "ROUND_TRIP";

function dateValue(value?: string) {
  return value ? value.slice(0, 10) : "";
}

export default function ItineraryFlightsPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [itinerary, setItinerary] = useState<Itinerary | null>(null);
  const [airports, setAirports] = useState<Airport[]>([]);

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [departureDate, setDepartureDate] = useState("");
  const [returnDate, setReturnDate] = useState("");
  const [tripType, setTripType] = useState<TripType>("ROUND_TRIP");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        setError("");

        const [itineraryResponse, airportsResponse] =
          await Promise.all([
            fetch(`${API_URL}/api/itineraries/${id}`, {
              credentials: "include",
              cache: "no-store",
            }),
            fetch(`${API_URL}/api/airports`, {
              credentials: "include",
              cache: "no-store",
            }),
          ]);

        if (!itineraryResponse.ok) {
          throw new Error("Unable to load itinerary.");
        }

        if (!airportsResponse.ok) {
          throw new Error("Unable to load airports.");
        }

        const itineraryData = await itineraryResponse.json();
        const airportData = await airportsResponse.json();

        const days = itineraryData.days || [];

        setItinerary({
          title: itineraryData.title || "My Itinerary",
          startDate: dateValue(itineraryData.startDate),
          days,
        });

        setAirports(airportData || []);

        setDepartureDate(dateValue(itineraryData.startDate));

        setReturnDate(
          dateValue(days[days.length - 1]?.date)
        );
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong."
        );
      } finally {
        setLoading(false);
      }
    }

    if (id) {
      loadData();
    }
  }, [id]);

  const firstDayCity = itinerary?.days[0]?.city || "";

  const destinationAirports = useMemo(
    () =>
      airports.filter(
        (airport) =>
          airport.city.trim().toLowerCase() ===
          firstDayCity.trim().toLowerCase()
      ),
    [airports, firstDayCity]
  );

  function handleSearch() {
    setError("");

    if (!itinerary?.days.length) {
      setError("Please add itinerary days before searching for flights.");
      return;
    }

    if (!from || !to) {
      setError("Please select both departure and arrival airports.");
      return;
    }

    if (from === to) {
      setError("Departure and arrival airports must be different.");
      return;
    }

    if (!departureDate) {
      setError("Please select a departure date.");
      return;
    }

    if (
      tripType === "ROUND_TRIP" &&
      (!returnDate || returnDate < departureDate)
    ) {
      setError("Return date must be on or after the departure date.");
      return;
    }

    const query = new URLSearchParams({
      from,
      to,
      departureDate,
      adults: "1",
    });

    if (tripType === "ROUND_TRIP") {
      query.set("returnDate", returnDate);
    }

    router.push(`/flights?${query.toString()}`);
  }

  if (loading) {
    return (
      <main style={{ padding: 40 }}>
        Loading itinerary flights...
      </main>
    );
  }

  return (
    <main
      style={{
        maxWidth: 1000,
        margin: "0 auto",
        padding: 32,
      }}
    >
      <Link href={`/itineraries/${id}`}>
        ← Back to Itinerary
      </Link>

      <h1 style={{ fontSize: 30, marginTop: 24 }}>
        Search Flights from Your Itinerary
      </h1>

      <p style={{ color: "#64748b", marginBottom: 24 }}>
        {itinerary?.title}
      </p>

      {error && (
        <p style={{ color: "red", marginBottom: 16 }}>
          {error}
        </p>
      )}

      {!itinerary?.days.length ? (
        <section
          style={{
            padding: 20,
            border: "1px solid #e2e8f0",
            borderRadius: 10,
          }}
        >
          Please add at least one day to your itinerary first.
        </section>
      ) : (
        <section
          style={{
            padding: 24,
            border: "1px solid #e2e8f0",
            borderRadius: 12,
          }}
        >
          <p style={{ marginBottom: 20 }}>
            **Destination city:** {firstDayCity}
          </p>

          <div style={{ marginBottom: 20 }}>
            <label>
              Trip type
              <select
                value={tripType}
                onChange={(event) =>
                  setTripType(event.target.value as TripType)
                }
                style={inputStyle}
              >
                <option value="ONE_WAY">One-way</option>
                <option value="ROUND_TRIP">Round-trip</option>
              </select>
            </label>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 16,
            }}
          >
            <label>
              Origin airport
              <select
                value={from}
                onChange={(event) => setFrom(event.target.value)}
                style={inputStyle}
                required
              >
                <option value="">Choose any origin airport</option>
                {airports.map((airport) => (
                  <option
                    key={airport._id}
                    value={airport.iataCode}
                  >
                    {airport.city} - {airport.name} ({airport.iataCode})
                  </option>
                ))}
              </select>
            </label>

            <label>
              Destination airport ({firstDayCity})
              <select
                value={to}
                onChange={(event) => setTo(event.target.value)}
                style={inputStyle}
                required
              >
                <option value="">Choose destination airport</option>
                {destinationAirports.map((airport) => (
                  <option
                    key={airport._id}
                    value={airport.iataCode}
                  >
                    {airport.name} ({airport.iataCode})
                  </option>
                ))}
              </select>
              {destinationAirports.length === 0 && (
                <p style={{ color: "#b45309", fontSize: 13 }}>
                  No airports found for {firstDayCity}.
                </p>
              )}
            </label>

            <label>
              Departure date
              <input
                type="date"
                value={departureDate}
                onChange={(event) =>
                  setDepartureDate(event.target.value)
                }
                style={inputStyle}
                required
              />
            </label>

            {tripType === "ROUND_TRIP" && (
              <label>
                Return date
                <input
                  type="date"
                  value={returnDate}
                  min={departureDate}
                  onChange={(event) =>
                    setReturnDate(event.target.value)
                  }
                  style={inputStyle}
                  required
                />
              </label>
            )}
          </div>

          <button
            type="button"
            onClick={handleSearch}
            disabled={destinationAirports.length === 0}
            style={{
              marginTop: 24,
              padding: "12px 20px",
              background: "#2563eb",
              color: "white",
              border: "none",
              borderRadius: 8,
              cursor: "pointer",
              fontWeight: 600,
            }}
          >
            Search Flights
          </button>
        </section>
      )}
    </main>
  );
}

const inputStyle = {
  display: "block",
  width: "100%",
  padding: 12,
  marginTop: 8,
  border: "1px solid #ccc",
  borderRadius: 8,
  background: "white",
  color: "#111827",
};
