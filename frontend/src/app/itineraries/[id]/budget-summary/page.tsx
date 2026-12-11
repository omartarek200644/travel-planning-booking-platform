
"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

type BudgetSummary = {
  displayCurrency: string;
  categories: Record<string, number>;
  dailyTotals: {
    dayNumber: number;
    date?: string;
    city: string;
    totalsByCategory: Record<string, number>;
    total: number;
    currency: string;
  }[];
  total: number;
};

export default function BudgetSummaryPage() {
  const params = useParams();
  const id = params.id as string;

  const [summary, setSummary] = useState<BudgetSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadSummary() {
      try {
        const response = await fetch(
  `${API_URL}/api/itineraries/${id}/budget-summary`,
  { credentials: "include" }
);

        if (!response.ok) {
          throw new Error("Could not load budget summary.");
        }

        const data = await response.json();
        setSummary(data);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Something went wrong."
        );
      } finally {
        setLoading(false);
      }
    }

    if (id) loadSummary();
  }, [id]);

  if (loading) return <main style={{ padding: 24 }}>Loading budget summary...</main>;
  if (error) return <main style={{ padding: 24, color: "red" }}>{error}</main>;
  if (!summary) return <main style={{ padding: 24 }}>No budget data available.</main>;

  const currency = summary.displayCurrency || "USD";

  const formatMoney = (amount: number) =>
    new Intl.NumberFormat("en", {
      style: "currency",
      currency,
    }).format(amount);

  return (
    <main style={{ maxWidth: 900, margin: "40px auto", padding: 24 }}>
      <h1>Budget Summary</h1>

      <section
        style={{
          padding: 24,
          margin: "24px 0",
          border: "1px solid #ddd",
          borderRadius: 10,
        }}
      >
        <h2>Total Itinerary Budget</h2>
        <p style={{ fontSize: 32, fontWeight: "bold" }}>
          {formatMoney(summary.total)}
        </p>
        <p>Display currency: {currency}</p>
      </section>

      <section style={{ marginBottom: 32 }}>
        <h2>Spending by Category</h2>
        {Object.entries(summary.categories || {}).length === 0 ? (
          <p>No category expenses available.</p>
        ) : (
          Object.entries(summary.categories).map(([category, amount]) => (
            <div
              key={category}
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: 12,
                borderBottom: "1px solid #ddd",
              }}
            >
              <span>{category}</span>
              <strong>{formatMoney(amount)}</strong>
            </div>
          ))
        )}
      </section>

      <section>
        <h2>Daily Spending</h2>
        {summary.dailyTotals?.length ? (
          summary.dailyTotals.map((day) => (
            <article
              key={day.dayNumber}
              style={{
                border: "1px solid #ddd",
                borderRadius: 8,
                padding: 16,
                marginBottom: 12,
              }}
            >
              <h3>
                Day {day.dayNumber} – {day.city}
              </h3>
              {day.date && <p>{day.date}</p>}

              {Object.entries(day.totalsByCategory || {}).map(
                ([category, amount]) => (
                  <p key={category}>
                    {category}: {formatMoney(amount)}
                  </p>
                )
              )}

              <strong>Daily Total: {formatMoney(day.total)}</strong>
            </article>
          ))
        ) : (
          <p>No daily expenses available.</p>
        )}
      </section>
    </main>
  );
}
