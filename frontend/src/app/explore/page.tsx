"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";
const ITEMS_PER_PAGE = 10;

type ItineraryDay = {
  _id?: string;
  dayNumber: number;
  date?: string;
  city: string;
};

type Itinerary = {
  _id: string;
  title: string;
  description?: string;
  country?: string;
  startDate?: string;
  days: ItineraryDay[];
  isPublic: boolean;
};

function getItineraries(data: any): Itinerary[] {
  if (Array.isArray(data)) {
    return data;
  }

  if (Array.isArray(data?.data)) {
    return data.data;
  }

  if (Array.isArray(data?.itineraries)) {
    return data.itineraries;
  }

  if (Array.isArray(data?.results)) {
    return data.results;
  }

  return [];
}

function formatDate(date?: string) {
  if (!date) return "Date not available";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Date not available";
  }

  return parsedDate.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function ExplorePage() {
  const [itineraries, setItineraries] = useState<Itinerary[]>([]);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [minDays, setMinDays] = useState("");
  const [maxDays, setMaxDays] = useState("");
  const [countryFilter, setCountryFilter] = useState("");
  const [cityFilter, setCityFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [cloningId, setCloningId] = useState("");

  const loadItineraries = useCallback(async (searchTerm = "") => {
    try {
      setLoading(true);
      setError("");
      setNotice("");

      const query = searchTerm.trim()
        ? `?search=${encodeURIComponent(searchTerm.trim())}`
        : "";

      const response = await fetch(
        `${API_URL}/api/itineraries/public${query}`,
        {
          method: "GET",
          credentials: "include",
          headers: {
            Accept: "application/json",
          },
        }
      );

      if (!response.ok) {
        throw new Error("Unable to load public itineraries.");
      }

      const data = await response.json();
      setItineraries(getItineraries(data));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading itineraries."
      );
      setItineraries([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadItineraries();
  }, [loadItineraries]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, minDays, maxDays, countryFilter, cityFilter]);

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    loadItineraries(search);
  };

  const handleClearSearch = () => {
    setSearch("");
    loadItineraries("");
  };

  const handleClone = async (itineraryId: string) => {
    try {
      setCloningId(itineraryId);
      setError("");
      setNotice("");

      const response = await fetch(
        `${API_URL}/api/itineraries/${itineraryId}/clone`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            Accept: "application/json",
          },
        }
      );

      if (response.status === 401 || response.status === 403) {
        throw new Error("Please sign in to clone an itinerary.");
      }

      if (!response.ok) {
        throw new Error("Unable to clone this itinerary.");
      }

      setNotice(
        "Itinerary cloned successfully. You can find your copy in My Itineraries."
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while cloning the itinerary."
      );
    } finally {
      setCloningId("");
    }
  };

  const filteredItineraries = itineraries.filter((itinerary) => {
    const duration = itinerary.days?.length || 0;

    const matchesMin =
      minDays === "" || duration >= Number(minDays);

    const matchesMax =
      maxDays === "" || duration <= Number(maxDays);

    const matchesCountry =
      !countryFilter.trim() ||
      (itinerary.country || "")
        .toLowerCase()
        .includes(countryFilter.trim().toLowerCase());

    const matchesCity =
      !cityFilter.trim() ||
      (itinerary.days || []).some((day) =>
        day.city.toLowerCase().includes(cityFilter.trim().toLowerCase())
      );

    return matchesMin && matchesMax && matchesCountry && matchesCity;
  });

  const totalPages = Math.max(
    1,
    Math.ceil(filteredItineraries.length / ITEMS_PER_PAGE)
  );

  const paginatedItineraries = filteredItineraries.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  return (
    <main
      style={{
        maxWidth: 1200,
        margin: "0 auto",
        padding: "40px 24px",
        minHeight: "100vh",
      }}
    >
      <section style={{ marginBottom: 32 }}>
        <h1
          style={{
            fontSize: 36,
            fontWeight: 800,
            marginBottom: 10,
            color: "#172554",
          }}
        >
          Explore Public Itineraries
        </h1>

        <p style={{ color: "#64748b", fontSize: 16 }}>
          Discover travel plans shared by other travelers.
          Find inspiration and create your own private copy.
        </p>
      </section>

      <form
        onSubmit={handleSearch}
        style={{
          display: "flex",
          gap: 12,
          marginBottom: 28,
          flexWrap: "wrap",
        }}
      >
        <input
          type="text"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by itinerary title, country, or city..."
          style={{
            flex: 1,
            minWidth: 220,
            padding: "14px 16px",
            border: "1px solid #cbd5e1",
            borderRadius: 8,
            fontSize: 15,
          }}
        />

        <button
          type="submit"
          disabled={loading}
          style={{
            padding: "14px 24px",
            backgroundColor: "#2563eb",
            color: "white",
            border: "none",
            borderRadius: 8,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Search
        </button>

        <button
          type="button"
          onClick={handleClearSearch}
          style={{
            padding: "14px 20px",
            backgroundColor: "#e2e8f0",
            color: "#334155",
            border: "none",
            borderRadius: 8,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Clear
        </button>
      </form>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: 16,
          marginBottom: 28,
          padding: 20,
          backgroundColor: "#f8fafc",
          border: "1px solid #e2e8f0",
          borderRadius: 10,
        }}
      >
        <div>
          <label style={{ display: "block", marginBottom: 8, fontWeight: 600 }}>
            Minimum Days
          </label>
          <input
            type="number"
            min="1"
            value={minDays}
            onChange={(event) => setMinDays(event.target.value)}
            placeholder="Minimum duration"
            style={{
              width: "100%",
              padding: 12,
              border: "1px solid #cbd5e1",
              borderRadius: 8,
            }}
          />
        </div>

        <div>
          <label style={{ display: "block", marginBottom: 8, fontWeight: 600 }}>
            Maximum Days
          </label>
          <input
            type="number"
            min="1"
            value={maxDays}
            onChange={(event) => setMaxDays(event.target.value)}
            placeholder="Maximum duration"
            style={{
              width: "100%",
              padding: 12,
              border: "1px solid #cbd5e1",
              borderRadius: 8,
            }}
          />
        </div>

        <div>
          <label style={{ display: "block", marginBottom: 8, fontWeight: 600 }}>
            Country
          </label>
          <input
            type="text"
            value={countryFilter}
            onChange={(event) => setCountryFilter(event.target.value)}
            placeholder="Filter by country"
            style={{
              width: "100%",
              padding: 12,
              border: "1px solid #cbd5e1",
              borderRadius: 8,
            }}
          />
        </div>

        <div>
          <label style={{ display: "block", marginBottom: 8, fontWeight: 600 }}>
            City
          </label>
          <input
            type="text"
            value={cityFilter}
            onChange={(event) => setCityFilter(event.target.value)}
            placeholder="Filter by city"
            style={{
              width: "100%",
              padding: 12,
              border: "1px solid #cbd5e1",
              borderRadius: 8,
            }}
          />
        </div>
      </div>

      {notice && (
        <div
          style={{
            padding: 14,
            marginBottom: 20,
            backgroundColor: "#dcfce7",
            color: "#166534",
            borderRadius: 8,
          }}
        >
          {notice}
        </div>
      )}

      {error && (
        <div
          style={{
            padding: 14,
            marginBottom: 20,
            backgroundColor: "#fee2e2",
            color: "#991b1b",
            borderRadius: 8,
          }}
        >
          {error}
        </div>
      )}

      {loading ? (
        <p style={{ color: "#64748b" }}>Loading itineraries...</p>
      ) : filteredItineraries.length === 0 ? (
        <div
          style={{
            padding: 40,
            textAlign: "center",
            backgroundColor: "#f8fafc",
            borderRadius: 12,
            color: "#64748b",
          }}
        >
          <h2 style={{ fontSize: 22, marginBottom: 8 }}>
            No public itineraries found
          </h2>
          <p>Try another search term.</p>
        </div>
      ) : (
        <>
          <section
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
              gap: 24,
            }}
          >
            {paginatedItineraries.map((itinerary) => {
              const cities = Array.from(
                new Set(
                  (itinerary.days || [])
                    .map((day) => day.city)
                    .filter(Boolean)
                )
              );

              return (
                <article
                  key={itinerary._id}
                  style={{
                    backgroundColor: "white",
                    border: "1px solid #e2e8f0",
                    borderRadius: 12,
                    padding: 22,
                    boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
                    display: "flex",
                    flexDirection: "column",
                  }}
                >
                  <span
                    style={{
                      color: "#2563eb",
                      fontSize: 12,
                      fontWeight: 700,
                      marginBottom: 10,
                      textTransform: "uppercase",
                    }}
                  >
                    Public Itinerary
                  </span>

                  <h2
                    style={{
                      fontSize: 21,
                      fontWeight: 700,
                      color: "#172554",
                      marginBottom: 10,
                    }}
                  >
                    {itinerary.title}
                  </h2>

                  <p style={{ color: "#64748b", marginBottom: 8 }}>
                    <strong>Country:</strong>{" "}
                    {itinerary.country || "Not specified"}
                  </p>

                  <p style={{ color: "#64748b", marginBottom: 8 }}>
                    <strong>Start Date:</strong>{" "}
                    {formatDate(itinerary.startDate)}
                  </p>

                  <p style={{ color: "#64748b", marginBottom: 8 }}>
                    <strong>Duration:</strong>{" "}
                    {itinerary.days?.length || 0} days
                  </p>

                  <p style={{ color: "#64748b", marginBottom: 12 }}>
                    <strong>Cities:</strong>{" "}
                    {cities.length > 0 ? cities.join(", ") : "Not specified"}
                  </p>

                  {itinerary.description && (
                    <p
                      style={{
                        color: "#475569",
                        marginBottom: 18,
                        lineHeight: 1.6,
                      }}
                    >
                      {itinerary.description}
                    </p>
                  )}

                  <div
                    style={{
                      display: "flex",
                      gap: 10,
                      marginTop: "auto",
                      flexWrap: "wrap",
                    }}
                  >
                    <Link
                      href={`/explore/${itinerary._id}`}
                      style={{
                        flex: 1,
                        textAlign: "center",
                        padding: "11px 12px",
                        backgroundColor: "#2563eb",
                        color: "white",
                        borderRadius: 8,
                        textDecoration: "none",
                        fontWeight: 600,
                      }}
                    >
                      View Itinerary
                    </Link>

                    <button
                      type="button"
                      onClick={() => handleClone(itinerary._id)}
                      disabled={cloningId === itinerary._id}
                      style={{
                        flex: 1,
                        padding: "11px 12px",
                        backgroundColor:
                          cloningId === itinerary._id ? "#94a3b8" : "#0f766e",
                        color: "white",
                        border: "none",
                        borderRadius: 8,
                        fontWeight: 600,
                        cursor:
                          cloningId === itinerary._id
                            ? "not-allowed"
                            : "pointer",
                      }}
                    >
                      {cloningId === itinerary._id
                        ? "Cloning..."
                        : "Clone Itinerary"}
                    </button>
                  </div>
                </article>
              );
            })}
          </section>

          <div
            style={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              gap: 16,
              marginTop: 32,
              flexWrap: "wrap",
            }}
          >
            <button
              type="button"
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              disabled={currentPage === 1}
              style={{
                padding: "10px 18px",
                border: "1px solid #cbd5e1",
                borderRadius: 8,
                backgroundColor: currentPage === 1 ? "#e2e8f0" : "#2563eb",
                color: currentPage === 1 ? "#64748b" : "white",
                cursor: currentPage === 1 ? "not-allowed" : "pointer",
              }}
            >
              Previous
            </button>

            <span style={{ color: "#334155", fontWeight: 600 }}>
              Page {currentPage} of {totalPages}
            </span>

            <button
              type="button"
              onClick={() =>
                setCurrentPage((page) => Math.min(totalPages, page + 1))
              }
              disabled={currentPage === totalPages}
              style={{
                padding: "10px 18px",
                border: "1px solid #cbd5e1",
                borderRadius: 8,
                backgroundColor:
                  currentPage === totalPages ? "#e2e8f0" : "#2563eb",
                color: currentPage === totalPages ? "#64748b" : "white",
                cursor:
                  currentPage === totalPages ? "not-allowed" : "pointer",
              }}
            >
              Next
            </button>
          </div>
        </>
      )}
    </main>
  );
}