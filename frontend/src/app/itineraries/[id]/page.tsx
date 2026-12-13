"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";

type ItineraryDay = {
  _id: string;
  dayNumber: number;
  city: string;
  date?: string;
};

type CityGroup = {
  city: string;
  days: ItineraryDay[];
  startDay: number;
  endDay: number;
};

type BudgetSummary = {
  displayCurrency: string;
  dailyTotals: {
    dayNumber: number;
    total: number;
    currency: string;
  }[];
};

type Itinerary = {
  _id: string;
  title: string;
  description?: string;
  country: string;
  startDate: string;
  displayCurrency?: string;
  isPublic?: boolean;
  days?: ItineraryDay[];
};

export default function ItineraryDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [itinerary, setItinerary] = useState<Itinerary | null>(null);
  const [budgetSummary, setBudgetSummary] = useState<BudgetSummary | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadItinerary = useCallback(async () => {
    try {
      setError("");

      // apiFetch already includes /api in its base URL, so pass only the path.
      const data = await apiFetch<Itinerary>(`/itineraries/${id}`);
      setItinerary(data);

      // The budget summary is optional. If it fails, the page still shows.
      try {
        const summary = await apiFetch<BudgetSummary>(
          `/itineraries/${id}/budget-summary`,
        );
        setBudgetSummary(summary);
      } catch {
        setBudgetSummary(null);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load itinerary details.",
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) loadItinerary();
  }, [id, loadItinerary]);

  function groupDaysByCity(days: ItineraryDay[]): CityGroup[] {
    const groups: CityGroup[] = [];

    days.forEach((day) => {
      const lastGroup = groups[groups.length - 1];

      if (lastGroup && lastGroup.city === day.city) {
        lastGroup.days.push(day);
        lastGroup.endDay = day.dayNumber;
      } else {
        groups.push({
          city: day.city,
          days: [day],
          startDay: day.dayNumber,
          endDay: day.dayNumber,
        });
      }
    });

    return groups;
  }

  function getCityGroupSubtotal(group: CityGroup): number {
    return group.days.reduce((sum, day) => {
      const dailyTotal = budgetSummary?.dailyTotals.find(
        (item) => item.dayNumber === day.dayNumber,
      );

      return sum + Number(dailyTotal?.total ?? 0);
    }, 0);
  }

  function formatMoney(amount: number, currency: string): string {
    try {
      return new Intl.NumberFormat("en", {
        style: "currency",
        currency,
      }).format(amount);
    } catch {
      return `${amount.toFixed(2)} ${currency}`;
    }
  }

  function getCityGroupHotelUrl(group: CityGroup, startDate: string): string {
    function getDayDate(day: ItineraryDay) {
      const date = day.date ? new Date(day.date) : new Date(startDate);

      if (!day.date) {
        date.setUTCDate(date.getUTCDate() + day.dayNumber - 1);
      }

      date.setUTCHours(0, 0, 0, 0);
      return date;
    }

    const firstDay = group.days[0];
    const lastDay = group.days[group.days.length - 1];

    if (!firstDay || !lastDay) return "/hotels";

    const checkInDate = getDayDate(firstDay);
    const checkOutDate = getDayDate(lastDay);

    checkOutDate.setUTCDate(checkOutDate.getUTCDate() + 1);

    const formatDate = (date: Date) => date.toISOString().slice(0, 10);

    const query = new URLSearchParams({
      destination: group.city,
      checkInDate: formatDate(checkInDate),
      checkOutDate: formatDate(checkOutDate),
      guests: "1",
    });

    return `/hotels?${query.toString()}`;
  }

  if (loading) {
    return <main style={containerStyle}>Loading itinerary...</main>;
  }

  if (error) {
    return (
      <main style={containerStyle}>
        <p style={{ color: "red" }}>{error}</p>
        <button onClick={() => router.push("/itineraries/itineraries")}>
          Back to Itineraries
        </button>
      </main>
    );
  }

  if (!itinerary) {
    return <main style={containerStyle}>Itinerary not found.</main>;
  }

  const days = itinerary.days || [];
  const cityGroups = groupDaysByCity(days);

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
      <button onClick={() => router.push("/itineraries/itineraries")}>
        ← Back to Itineraries
      </button>

      <section style={headerStyle}>
        <h1 style={{ fontSize: 30, marginBottom: 12 }}>{itinerary.title}</h1>

        {itinerary.description && (
          <p style={{ color: "#666" }}>{itinerary.description}</p>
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
          <strong>Total Days:</strong> {days.length}
        </p>

        <p>
          <strong>City Groups:</strong> {cityGroups.length}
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

        {days.length === 0 ? (
          <p>No days have been added yet.</p>
        ) : (
          days.map((day) => (
            <div key={day._id} style={dayStyle}>
              <strong>
                Day {day.dayNumber}: {day.city}
              </strong>

              {day.date && (
                <span>
                  {" "}
                  – {new Date(day.date).toLocaleDateString()}
                </span>
              )}
            </div>
          ))
        )}
      </section>

      <section style={sectionStyle}>
        <h2>City Groups</h2>

        <p style={{ color: "#666", marginBottom: 20 }}>
          Consecutive itinerary days in the same city are grouped together.
        </p>

        {cityGroups.length === 0 ? (
          <p>No city groups available.</p>
        ) : (
          <div style={gridStyle}>
            {cityGroups.map((group, index) => (
              <article key={`${group.city}-${index}`} style={cardStyle}>
                <h3 style={{ fontSize: 20 }}>{group.city}</h3>

                <p style={{ marginTop: 12 }}>
                  <strong>Days:</strong>{" "}
                  {group.startDay === group.endDay
                    ? `Day ${group.startDay}`
                    : `Day ${group.startDay} – Day ${group.endDay}`}
                </p>

                <p>
                  <strong>Duration:</strong> {group.days.length}{" "}
                  {group.days.length === 1 ? "day" : "days"}
                </p>

                <p>
                  <strong>Budget Subtotal:</strong>{" "}
                  {budgetSummary
                    ? formatMoney(
                        getCityGroupSubtotal(group),
                        budgetSummary.displayCurrency ||
                          itinerary.displayCurrency ||
                          "USD",
                      )
                    : "Unavailable"}
                </p>

                <p>
                  <strong>Day numbers:</strong>{" "}
                  {group.days.map((day) => day.dayNumber).join(", ")}
                </p>

                <Link
                  href={getCityGroupHotelUrl(group, itinerary.startDate)}
                  style={{
                    ...buttonStyle,
                    display: "inline-block",
                    marginTop: 12,
                    textDecoration: "none",
                  }}
                >
                  Find Hotels in {group.city}
                </Link>

                <Link
                  href={`/itineraries/${id}/flights`}
                  style={{
                    display: "inline-block",
                    marginTop: 12,
                    marginLeft: 10,
                    padding: "10px 14px",
                    backgroundColor: "#0f766e",
                    color: "#ffffff",
                    borderRadius: 8,
                    textDecoration: "none",
                    fontWeight: 600,
                  }}
                >
                  Search Flights Between Cities
                </Link>
              </article>
            ))}
          </div>
        )}

        <button
          onClick={() => router.push(`/itineraries/${id}/days`)}
          style={{ ...buttonStyle, marginTop: 20 }}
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