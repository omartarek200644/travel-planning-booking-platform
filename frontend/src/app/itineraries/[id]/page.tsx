
"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

type Itinerary = {
  _id: string;
  title: string;
  description?: string;
  country: string;
  startDate: string;
  displayCurrency?: string;
  isPublic?: boolean;
  days?: {
    _id: string;
    dayNumber: number;
    city: string;
    date?: string;
  }[];
};

export default function ItineraryDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [itinerary, setItinerary] = useState<Itinerary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadItinerary = useCallback(async () => {
    try {
      setError("");

      const response = await fetch(
        `${API_URL}/api/itineraries/${id}`,
        { credentials: "include" }
      );

      if (!response.ok) {
        throw new Error("Could not load itinerary details.");
      }

      const data = await response.json();
      setItinerary(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) loadItinerary();
  }, [id, loadItinerary]);

  if (loading) {
    return <main style={containerStyle}>Loading itinerary...</main>;
  }

  if (error) {
    return (
      <main style={containerStyle}>
        <p style={{ color: "red" }}>{error}</p>
        <button onClick={() => router.push("/itineraries")}>
          Back to Itineraries
        </button>
      </main>
    );
  }

  if (!itinerary) {
    return <main style={containerStyle}>Itinerary not found.</main>;
  }

  const sections = [
    {
      title: "Edit Itinerary",
      description: "Update the itinerary title, country, dates and settings.",
      path: `/itineraries/${id}/edit`,
    },
    {
      title: "Manage Days",
      description: "Add, edit, delete and reorder itinerary days.",
      path: `/itineraries/${id}/days`,
    },
    {
      title: "Manage Activities",
      description: "Manage activities and upload activity images.",
      path: `/itineraries/${id}/activities`,
    },
    {
      title: "Manage Budget",
      description: "Add, edit and delete daily budget expenses.",
      path: `/itineraries/${id}/budget`,
    },
    {
      title: "Budget Summary",
      description: "View total spending, categories and daily totals.",
      path: `/itineraries/${id}/budget-summary`,
    },
    {
      title: "Transport Costs",
      description: "Manage transport expenses between cities.",
      path: `/itineraries/${id}/transport`,
    },
  ];

  return (
    <main style={containerStyle}>
      <button onClick={() => router.push("/itineraries")}>
        ← Back to Itineraries
      </button>

      <section style={headerStyle}>
        <h1 style={{ fontSize: 30, marginBottom: 12 }}>
          {itinerary.title}
        </h1>

        {itinerary.description && (
          <p style={{ color: "#666" }}>
            {itinerary.description}
          </p>
        )}

        <p>
          <strong>Country:</strong> {itinerary.country}
        </p>

        <p>
          <strong>Start Date:</strong>{" "}
          {new Date(itinerary.startDate).toLocaleDateString()}
        </p>

        <p>
          <strong>Display Currency:</strong>{" "}
          {itinerary.displayCurrency || "Not specified"}
        </p>

        <p>
          <strong>Visibility:</strong>{" "}
          {itinerary.isPublic ? "Public" : "Private"}
        </p>

        <p>
          <strong>Number of Days:</strong>{" "}
          {itinerary.days?.length || 0}
        </p>
      </section>

      <h2 style={{ marginTop: 32 }}>Itinerary Management</h2>

      <div style={gridStyle}>
        {sections.map((section) => (
          <article key={section.path} style={cardStyle}>
            <h3>{section.title}</h3>

            <p style={{ color: "#666", minHeight: 48 }}>
              {section.description}
            </p>

            <button
              onClick={() => router.push(section.path)}
              style={buttonStyle}
            >
              Open
            </button>
          </article>
        ))}
      </div>

      <section style={sectionStyle}>
        <h2>Itinerary Days</h2>

        {!itinerary.days?.length ? (
          <p>No days have been added yet.</p>
        ) : (
          itinerary.days.map((day) => (
            <div key={day._id} style={dayStyle}>
              <strong>
                Day {day.dayNumber}: {day.city}
              </strong>
              {day.date && (
                <span> – {new Date(day.date).toLocaleDateString()}</span>
              )}
            </div>
          ))
        )}

        <button
          onClick={() => router.push(`/itineraries/${id}/days`)}
          style={{ ...buttonStyle, marginTop: 16 }}
        >
          Manage Days
        </button>
      </section>
    </main>
  );
}

const containerStyle: React.CSSProperties = {
  maxWidth: 1000,
  margin: "40px auto",
  padding: 24,
};

const headerStyle: React.CSSProperties = {
  marginTop: 24,
  padding: 24,
  border: "1px solid #ddd",
  borderRadius: 10,
  lineHeight: 1.8,
};

const gridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
  gap: 16,
  marginTop: 20,
};

const cardStyle: React.CSSProperties = {
  padding: 20,
  border: "1px solid #ddd",
  borderRadius: 10,
};

const buttonStyle: React.CSSProperties = {
  padding: "10px 16px",
  border: "none",
  borderRadius: 6,
  background: "#2563eb",
  color: "white",
  cursor: "pointer",
};

const sectionStyle: React.CSSProperties = {
  marginTop: 32,
  padding: 24,
  border: "1px solid #ddd",
  borderRadius: 10,
};

const dayStyle: React.CSSProperties = {
  padding: 12,
  borderBottom: "1px solid #ddd",
};
