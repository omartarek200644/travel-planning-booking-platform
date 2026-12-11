"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"
).replace(/\/+$/, "");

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

type CityGroup = {
  city: string;
  days: ItineraryDay[];
};

type Itinerary = {
  title: string;
  days: ItineraryDay[];
};

type FlightSelection = {
  from: string;
  to: string;
  departureDate: string;
};

function groupDaysByCity(days: ItineraryDay[]): CityGroup[] {
  const groups: CityGroup[] = [];

  for (const day of days) {
    const city = (day.city || "").trim();
    const lastGroup = groups[groups.length - 1];

    if (
      lastGroup &&
      lastGroup.city.toLowerCase() === city.toLowerCase()
    ) {
      lastGroup.days.push(day);
    } else {
      groups.push({
        city,
        days: [day],
      });
    }
  }

  return groups;
}

export default function ItineraryFlightsPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [itinerary, setItinerary] = useState<Itinerary | null>(null);
  const [airports, setAirports] = useState<Airport[]>([]);
  const [selections, setSelections] = useState<
    Record<number, FlightSelection>
  >({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        setError("");

        const [itineraryResponse, airportsResponse] = await Promise.all([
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

        setItinerary({
          title: itineraryData.title || "My Itinerary",
          days: itineraryData.days || [],
        });

        setAirports(airportData || []);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Something went wrong."
        );
      } finally {
        setLoading(false);
      }
    }

    if (id) {
      loadData();
    }
  }, [id]);

  const cityGroups = useMemo(
    () => groupDaysByCity(itinerary?.days || []),
    [itinerary]
  );

  function getAirportsForCity(city: string) {
    return airports.filter(
      (airport) =>
        airport.city.trim().toLowerCase() === city.trim().toLowerCase()
    );
  }

  function updateSelection(
    index: number,
    field: keyof FlightSelection,
    value: string,
    defaultDate: string
  ) {
    setSelections((previous) => {
      const current = previous[index] || {
        from: "",
        to: "",
        departureDate: defaultDate,
      };

      return {
        ...previous,
        [index]: {
          ...current,
          [field]: value,
        },
      };
    });
  }

  function searchFlights(
    index: number,
    fromCity: string,
    toCity: string,
    defaultDate: string
  ) {
    const selection = selections[index] || {
      from: "",
      to: "",
      departureDate: defaultDate,
    };

    if (!selection.from || !selection.to) {
      setError("Please select an airport for both cities.");
      return;
    }

    if (!selection.departureDate) {
      setError("Please select a departure date.");
      return;
    }

    if (selection.from === selection.to) {
      setError("Departure and arrival airports must be different.");
      return;
    }

    setError("");

    const query = new URLSearchParams({
      from: selection.from,
      to: selection.to,
      departureDate: selection.departureDate,
      adults: "1",
    });

    router.push(`/flights?${query.toString()}`);
  }

  if (loading) {
    return <main style={{ padding: 40 }}>Loading itinerary flights...</main>;
  }

  if (error && !itinerary) {
    return <main style={{ padding: 40, color: "red" }}>{error}</main>;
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
        Search Flights Between Cities
      </h1>

      <p style={{ color: "#64748b", marginBottom: 24 }}>
        {itinerary?.title}
      </p>

      {error && (
        <p style={{ color: "red", marginBottom: 16 }}>{error}</p>
      )}

      {cityGroups.length < 2 ? (
        <section
          style={{
            padding: 20,
            border: "1px solid #e2e8f0",
            borderRadius: 10,
          }}
        >
          Add days in at least two different consecutive cities to search
          for flights between them.
        </section>
      ) : (
        cityGroups.slice(0, -1).map((fromGroup, index) => {
          const toGroup = cityGroups[index + 1];

          const fromAirports = getAirportsForCity(fromGroup.city);
          const toAirports = getAirportsForCity(toGroup.city);

          const defaultDate = String(
            toGroup.days[0]?.date || ""
          ).slice(0, 10);

          const selection = selections[index] || {
            from: "",
            to: "",
            departureDate: defaultDate,
          };

          return (
            <section
              key={`${fromGroup.city}-${toGroup.city}-${index}`}
              style={{
                padding: 24,
                marginBottom: 20,
                border: "1px solid #e2e8f0",
                borderRadius: 12,
              }}
            >
              <h2 style={{ fontSize: 21, marginBottom: 8 }}>
                {fromGroup.city} → {toGroup.city}
              </h2>

              <p style={{ color: "#64748b", marginBottom: 20 }}>
                Suggested departure date: {defaultDate || "Not available"}
              </p>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: 16,
                }}
              >
                <label>
                  Departure airport
                  <select
                    value={selection.from}
                    onChange={(event) =>
                      updateSelection(
                        index,
                        "from",
                        event.target.value,
                        defaultDate
                      )
                    }
                    style={{
                      display: "block",
                      width: "100%",
                      padding: 12,
                      marginTop: 8,
                      border: "1px solid #ccc",
                      borderRadius: 8,
                    }}
                  >
                    <option value="">Select airport</option>
                    {fromAirports.map((airport) => (
                      <option key={airport._id} value={airport.iataCode}>
                        {airport.name} ({airport.iataCode})
                      </option>
                    ))}
                  </select>
                  {fromAirports.length === 0 && (
                    <small>No airport found for {fromGroup.city}.</small>
                  )}
                </label>

                <label>
                  Arrival airport
                  <select
                    value={selection.to}
                    onChange={(event) =>
                      updateSelection(
                        index,
                        "to",
                        event.target.value,
                        defaultDate
                      )
                    }
                    style={{
                      display: "block",
                      width: "100%",
                      padding: 12,
                      marginTop: 8,
                      border: "1px solid #ccc",
                      borderRadius: 8,
                    }}
                  >
                    <option value="">Select airport</option>
                    {toAirports.map((airport) => (
                      <option key={airport._id} value={airport.iataCode}>
                        {airport.name} ({airport.iataCode})
                      </option>
                    ))}
                  </select>
                  {toAirports.length === 0 && (
                    <small>No airport found for {toGroup.city}.</small>
                  )}
                </label>

                <label>
                  Departure date
                  <input
                    type="date"
                    value={selection.departureDate}
                    onChange={(event) =>
                      updateSelection(
                        index,
                        "departureDate",
                        event.target.value,
                        defaultDate
                      )
                    }
                    style={{
                      display: "block",
                      width: "100%",
                      padding: 12,
                      marginTop: 8,
                      border: "1px solid #ccc",
                      borderRadius: 8,
                    }}
                  />
                </label>
              </div>

              <button
                type="button"
                onClick={() =>
                  searchFlights(
                    index,
                    fromGroup.city,
                    toGroup.city,
                    defaultDate
                  )
                }
                disabled={fromAirports.length === 0 || toAirports.length === 0}
                style={{
                  marginTop: 20,
                  padding: "12px 20px",
                  background: "#2563eb",
                  color: "white",
                  border: "none",
                  borderRadius: 8,
                  cursor: "pointer",
                }}
              >
                Search Flights
              </button>
            </section>
          );
        })
      )}
    </main>
  );
}
