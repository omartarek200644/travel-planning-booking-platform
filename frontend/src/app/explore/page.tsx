

"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

type Budget = {
  _id: string;
  category: string;
  amount: number;
  currency: string;
};

type Activity = {
  _id: string;
  name: string;
  description?: string;
  time?: string;
  cost?: number;
  images?: string[];
};

type ItineraryDay = {
  _id: string;
  dayNumber: number;
  date: string;
  city: string;
  notes?: string;
  activities?: Activity[];
  budgets?: Budget[];
};

type TransportCost = {
  _id: string;
  dayNumber: number;
  fromCity: string;
  toCity: string;
  amount: number;
  currency: string;
};

type Itinerary = {
  _id: string;
  title: string;
  description?: string;
  country?: string;
  startDate: string;
  displayCurrency?: string;
  isPublic: boolean;
  clonedFrom?: string;
  days: ItineraryDay[];
  transportCosts?: TransportCost[];
};

function formatDate(value?: string) {
  if (!value) return "Date not available";
  return value.slice(0, 10);
}

function formatCategory(value: string) {
  return value.replace(/_/g, " ");
}

export default function PublicItineraryPage() {
  const params = useParams();
  const id = params.id as string;

  const [itinerary, setItinerary] = useState<Itinerary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadItinerary() {
      try {
        setError("");

        const response = await fetch(
          `${API_URL}/api/itineraries/${id}`,
          {
            credentials: "include",
            cache: "no-store",
          }
        );

        if (!response.ok) {
          throw new Error(
            response.status === 403 || response.status === 404
              ? "This itinerary is not publicly available."
              : "Unable to load this itinerary."
          );
        }

        const data = await response.json();

        if (!data.isPublic) {
          throw new Error("This itinerary is not publicly available.");
        }

        setItinerary({
          ...data,
          days: data.days || [],
          transportCosts: data.transportCosts || [],
        });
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
      loadItinerary();
    }
  }, [id]);

  if (loading) {
    return (
      <main style={{ padding: 40 }}>
        Loading public itinerary...
      </main>
    );
  }

  if (error || !itinerary) {
    return (
      <main style={containerStyle}>
        <Link href="/explore">← Back to Explore</Link>
        <p style={{ color: "red", marginTop: 24 }}>
          {error || "Itinerary not found."}
        </p>
      </main>
    );
  }

  return (
    <main style={containerStyle}>
      <Link href="/explore">← Back to Explore</Link>

      <header style={sectionStyle}>
        <p style={{ color: "#64748b" }}>Public itinerary</p>

        <h1 style={{ fontSize: 32, margin: "12px 0" }}>
          {itinerary.title}
        </h1>

        {itinerary.country && (
          <p>
            <strong>Country:</strong> {itinerary.country}
          </p>
        )}

        {itinerary.description && (
          <p style={{ marginTop: 12 }}>
            {itinerary.description}
          </p>
        )}

        <p style={{ marginTop: 12 }}>
          <strong>Start date:</strong>{" "}
          {formatDate(itinerary.startDate)}
        </p>

        <p>
          <strong>Display currency:</strong>{" "}
          {itinerary.displayCurrency || "USD"}
        </p>

        {itinerary.clonedFrom && (
          <p style={{ color: "#64748b", marginTop: 12 }}>
            This itinerary was cloned from another public itinerary.
          </p>
        )}
      </header>

      <section style={sectionStyle}>
        <h2 style={headingStyle}>Itinerary Days</h2>

        {itinerary.days.length === 0 ? (
          <p>No days have been added to this itinerary.</p>
        ) : (
          itinerary.days.map((day) => (
            <article key={day._id} style={dayStyle}>
              <h3 style={{ fontSize: 20 }}>
                Day {day.dayNumber} – {day.city}
              </h3>

              <p style={{ color: "#64748b", marginTop: 6 }}>
                {formatDate(day.date)}
              </p>

              {day.notes && (
                <p style={{ marginTop: 12 }}>{day.notes}</p>
              )}

              <div style={{ marginTop: 20 }}>
                <h4 style={subheadingStyle}>Activities</h4>

                {!day.activities?.length ? (
                  <p>No activities added.</p>
                ) : (
                  day.activities.map((activity) => (
                    <div key={activity._id} style={itemStyle}>
                      <h5 style={{ fontSize: 17 }}>
                        {activity.name}
                      </h5>

                      {activity.description && (
                        <p>{activity.description}</p>
                      )}

                      {activity.time && (
                        <p>
                          <strong>Time:</strong> {activity.time}
                        </p>
                      )}

                      {activity.cost !== undefined && (
                        <p>
                          <strong>Cost:</strong> {activity.cost}{" "}
                          {itinerary.displayCurrency || ""}
                        </p>
                      )}

                      {activity.images?.length ? (
                        <div style={imageGridStyle}>
                          {activity.images.map((image, index) => (
                            <img
                              key={`${activity._id}-${index}`}
                              src={image}
                              alt={`${activity.name} ${index + 1}`}
                              style={imageStyle}
                            />
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ))
                )}
              </div>

              <div style={{ marginTop: 20 }}>
                <h4 style={subheadingStyle}>Budget Entries</h4>

                {!day.budgets?.length ? (
                  <p>No budget entries added.</p>
                ) : (
                  day.budgets.map((budget) => (
                    <p key={budget._id} style={{ marginTop: 8 }}>
                      <strong>
                        {formatCategory(budget.category)}:
                      </strong>{" "}
                      {Number(budget.amount).toFixed(2)}{" "}
                      {budget.currency}
                    </p>
                  ))
                )}
              </div>
            </article>
          ))
        )}
      </section>

      <section style={sectionStyle}>
        <h2 style={headingStyle}>Intercity Transportation</h2>

        {!itinerary.transportCosts?.length ? (
          <p>No intercity transportation costs added.</p>
        ) : (
          itinerary.transportCosts.map((item) => (
            <div key={item._id} style={itemStyle}>
              <h3>
                {item.fromCity} → {item.toCity}
              </h3>
              <p>Day {item.dayNumber}</p>
              <p>
                Cost: {Number(item.amount).toFixed(2)}{" "}
                {item.currency}
              </p>
            </div>
          ))
        )}
      </section>
    </main>
  );
}

const containerStyle = {
  maxWidth: 1000,
  margin: "0 auto",
  padding: 32,
  color: "#111827",
};

const sectionStyle = {
  padding: 24,
  marginTop: 24,
  border: "1px solid #e2e8f0",
  borderRadius: 12,
  background: "#ffffff",
};

const dayStyle = {
  padding: 20,
  marginTop: 18,
  border: "1px solid #e2e8f0",
  borderRadius: 10,
  background: "#f8fafc",
};

const itemStyle = {
  padding: 14,
  marginTop: 12,
  border: "1px solid #e2e8f0",
  borderRadius: 8,
  background: "#ffffff",
};

const headingStyle = {
  fontSize: 24,
  marginBottom: 16,
};

const subheadingStyle = {
  fontSize: 18,
  marginBottom: 10,
};

const imageGridStyle = {
  display: "flex",
  flexWrap: "wrap" as const,
  gap: 12,
  marginTop: 12,
};

const imageStyle = {
  width: 180,
  height: 130,
  objectFit: "cover" as const,
  borderRadius: 8,
};
