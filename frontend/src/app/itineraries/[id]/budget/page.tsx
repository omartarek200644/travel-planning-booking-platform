"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

type Budget = {
  _id: string;
  category: string;
  amount: number;
  currency: string;
};

type ItineraryDay = {
  _id: string;
  dayNumber: number;
  city: string;
  budgets: Budget[];
};

type BudgetSummary = {
  total?: number;
  displayCurrency?: string;
  categories?: Record<string, number>;
  dailyTotals?: {
    dayNumber: number;
    city: string;
    total: number;
    currency: string;
  }[];
};

// Default currency for new budget entries.
const DEFAULT_CURRENCY = "EGP";

export default function BudgetPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [days, setDays] = useState<ItineraryDay[]>([]);
  const [summary, setSummary] = useState<BudgetSummary | null>(null);

  const [selectedDay, setSelectedDay] = useState("");
  const [category, setCategory] = useState("accommodation");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState(DEFAULT_CURRENCY);
  const [editingId, setEditingId] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadData = useCallback(async () => {
    try {
      setError("");

      const [itineraryResponse, summaryResponse] = await Promise.all([
        fetch(`${API_URL}/itineraries/${id}`, {
          credentials: "include",
        }),
        fetch(`${API_URL}/itineraries/${id}/budget-summary`, {
          credentials: "include",
        }),
      ]);

      if (!itineraryResponse.ok) {
        throw new Error("Unable to load itinerary.");
      }

      const itinerary = await itineraryResponse.json();

      const itineraryDays = (itinerary.days || []).map(
        (day: ItineraryDay) => ({
          ...day,
          budgets: day.budgets || [],
        })
      );

      setDays(itineraryDays);

      if (!selectedDay && itineraryDays.length > 0) {
        setSelectedDay(itineraryDays[0]._id);
      }

      if (summaryResponse.ok) {
        setSummary(await summaryResponse.json());
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, [id, selectedDay]);

  useEffect(() => {
    if (id) loadData();
  }, [id, loadData]);

  function resetForm() {
    setCategory("accommodation");
    setAmount("");
    setCurrency(DEFAULT_CURRENCY);
    setEditingId("");
  }

  async function saveBudget(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedDay || !amount || Number(amount) < 0) {
      setError("Please select a day and enter a valid amount.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const url = editingId
        ? `${API_URL}/itineraries/${id}/budgets/${editingId}`
        : `${API_URL}/itineraries/${id}/days/${selectedDay}/budgets`;

      const response = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          category,
          amount: Number(amount),
          currency,
        }),
      });

      if (!response.ok) {
        throw new Error(
          (await response.text()) || "Unable to save budget."
        );
      }

      resetForm();
      setMessage("Budget entry saved successfully.");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  function editBudget(budget: Budget) {
    setEditingId(budget._id);
    setCategory(budget.category);
    setAmount(String(budget.amount));
    setCurrency(budget.currency || DEFAULT_CURRENCY);
  }

  async function deleteBudget(budgetId: string) {
    if (!window.confirm("Delete this budget entry?")) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API_URL}/itineraries/${id}/budgets/${budgetId}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error(
          (await response.text()) || "Unable to delete budget."
        );
      }

      setMessage("Budget entry deleted.");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  const selectedDayData = days.find(
    (day) => day._id === selectedDay
  );

  if (loading) {
    return <main style={{ padding: "40px" }}>Loading budget...</main>;
  }

  return (
    <main style={containerStyle}>
      <button onClick={() => router.push("/itineraries/itineraries")}>
        ← Back to Itineraries
      </button>

      <h1 style={{ fontSize: "30px", marginTop: "24px" }}>
        Budget Management
      </h1>

      <p style={{ color: "#666" }}>
        Manage your travel expenses and monitor your budget.
      </p>

      {error && <p style={{ color: "red" }}>{error}</p>}
      {message && <p style={{ color: "green" }}>{message}</p>}

      <section style={sectionStyle}>
        <h2>Budget Summary</h2>

        {summary ? (
          <>
            <p>
              <strong>Display Currency:</strong>{" "}
              {summary.displayCurrency || "Not available"}
            </p>

            <h3>Category Totals</h3>

            {summary.categories &&
              Object.entries(summary.categories).map(([name, value]) => (
                <p key={name}>
                  {name}: {Number(value).toFixed(2)}
                </p>
              ))}

            <h3>Daily Totals</h3>

            {summary.dailyTotals?.map((day) => (
              <p key={day.dayNumber}>
                Day {day.dayNumber} – {day.city}:{" "}
                {Number(day.total).toFixed(2)} {day.currency}
              </p>
            ))}
          </>
        ) : (
          <p>Budget summary is not available yet.</p>
        )}
      </section>

      {days.length === 0 ? (
        <section style={sectionStyle}>
          <p>Add itinerary days before managing your budget.</p>
        </section>
      ) : (
        <>
          <section style={sectionStyle}>
            <h2>{editingId ? "Edit Budget Entry" : "Add Budget Entry"}</h2>

            <form onSubmit={saveBudget}>
              <label>Select Day</label>

              <select
                value={selectedDay}
                onChange={(event) => {
                  setSelectedDay(event.target.value);
                  resetForm();
                }}
                style={inputStyle}
                disabled={Boolean(editingId)}
              >
                {days.map((day) => (
                  <option key={day._id} value={day._id}>
                    Day {day.dayNumber} – {day.city}
                  </option>
                ))}
              </select>

              <label>Category</label>

              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                style={inputStyle}
              >
                <option value="food">Food</option>
                <option value="accommodation">Accommodation</option>
                <option value="local_transportation">
                  Local Transportation
                </option>
                <option value="activities">Activities</option>
              </select>

              <label>Amount</label>

              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                style={inputStyle}
              />

              <label>Currency</label>

              <select
                value={currency}
                onChange={(event) => setCurrency(event.target.value)}
                style={inputStyle}
              >
                <option value="EGP">EGP</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="AED">AED</option>
              </select>

              <button type="submit" disabled={saving}>
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Save Changes"
                    : "Add Budget"}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  style={{ marginLeft: "10px" }}
                >
                  Cancel
                </button>
              )}
            </form>
          </section>

          <section style={sectionStyle}>
            <h2>
              Entries – Day {selectedDayData?.dayNumber}
            </h2>

            {!selectedDayData?.budgets.length ? (
              <p>No budget entries for this day.</p>
            ) : (
              selectedDayData.budgets.map((budget) => (
                <article key={budget._id} style={entryStyle}>
                  <h3>{budget.category}</h3>

                  <p>
                    {budget.amount} {budget.currency}
                  </p>

                  <button
                    type="button"
                    onClick={() => editBudget(budget)}
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => deleteBudget(budget._id)}
                    style={{ marginLeft: "10px" }}
                  >
                    Delete
                  </button>
                </article>
              ))
            )}
          </section>
        </>
      )}
    </main>
  );
}

const containerStyle: React.CSSProperties = {
  maxWidth: "850px",
  margin: "40px auto",
  padding: "24px",
};

const sectionStyle: React.CSSProperties = {
  marginTop: "25px",
  padding: "20px",
  border: "1px solid #ddd",
  borderRadius: "8px",
};

const entryStyle: React.CSSProperties = {
  padding: "15px 0",
  borderBottom: "1px solid #ddd",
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