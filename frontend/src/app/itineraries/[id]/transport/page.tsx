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

const CURRENCIES = ["USD", "EGP", "EUR", "GBP", "AED"];

type TransportCost = {
  _id: string;
  dayNumber: number;
  fromCity: string;
  toCity: string;
  amount: number;
  currency: string;
  mode: string;
};

type Itinerary = {
  days: { dayNumber: number; city: string }[];
  transportCosts: TransportCost[];
  displayCurrency: string;
};

export default function TransportPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [itinerary, setItinerary] = useState<Itinerary | null>(null);
  const [cityOptions, setCityOptions] = useState<CityOption[]>([]);
  const [dayNumber, setDayNumber] = useState("1");
  const [fromCity, setFromCity] = useState("");
  const [toCity, setToCity] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [editingId, setEditingId] = useState("");
  const [mode, setMode] = useState("");
  const [rateFetchedAt, setRateFetchedAt] = useState<string | null>(null);
  const [rates, setRates] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadData = useCallback(async () => {
    try {
      setError("");

      const response = await fetch(
        `${API_URL}/itineraries/${id}`,
        { credentials: "include" }
      );

      if (!response.ok) {
        throw new Error("Unable to load itinerary.");
      }

      const data = await response.json();

      setItinerary({
        ...data,
        days: data.days || [],
        transportCosts: data.transportCosts || [],
      });

      if (data.days?.length && !editingId) {
        setDayNumber("1");
      }

      // Only offer cities in this itinerary's countries.
      const countries: string[] = data.countries?.length
        ? data.countries
        : data.country
          ? [data.country]
          : [];

      const options = await fetchCityOptions(API_URL, countries);

      setCityOptions(options);
      setFromCity((current) => current || options[0]?.name || "");
      setToCity(
        (current) => current || options[1]?.name || options[0]?.name || ""
      );

      const base = data.displayCurrency || "USD";

      const ratesResponse = await fetch(
        `${API_URL}/itineraries/exchange-rates/${base}`,
        { credentials: "include" }
      );

      if (ratesResponse.ok) {
        const ratesData = await ratesResponse.json();
        setRates(ratesData.rates || ratesData);
        setRateFetchedAt(ratesData.fetchedAt || null);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, [id, editingId]);

  useEffect(() => {
    if (id) loadData();
  }, [id, loadData]);

  function resetForm() {
    setDayNumber("1");
    setFromCity(cityOptions[0]?.name ?? "");
    setToCity(cityOptions[1]?.name ?? cityOptions[0]?.name ?? "");
    setAmount("");
    setCurrency("USD");
    setEditingId("");
    setMode("");
  }

  function renderCityOptions(current: string) {
    return withCurrentCity(cityOptions, current).map((option) => (
      <option key={option.name} value={option.name}>
        {cityLabel(option)}
      </option>
    ));
  }

  async function saveTransport(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (fromCity === toCity) {
      setError("Departure and destination cities must be different.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const url = editingId
        ? `${API_URL}/itineraries/${id}/transport-costs/${editingId}`
        : `${API_URL}/itineraries/${id}/transport-costs`;

      const response = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: mode.trim(),
          dayNumber: Number(dayNumber),
          fromCity,
          toCity,
          amount: Number(amount),
          currency,
        }),
      });

      if (!response.ok) {
        throw new Error(
          (await response.text()) || "Unable to save transport cost."
        );
      }

      resetForm();
      setMessage("Transport cost saved successfully.");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  function editTransport(item: TransportCost) {
    setEditingId(item._id);
    setDayNumber(String(item.dayNumber));
    setFromCity(item.fromCity);
    setToCity(item.toCity);
    setAmount(String(item.amount));
    setCurrency(item.currency);
    setMode(item.mode || "");
  }

  async function deleteTransport(itemId: string) {
    if (!window.confirm("Delete this transportation cost?")) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API_URL}/itineraries/${id}/transport-costs/${itemId}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error(
          (await response.text()) || "Unable to delete transport cost."
        );
      }

      setMessage("Transport cost deleted.");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  function convertAmount(item: TransportCost) {
    const displayCurrency = itinerary?.displayCurrency || "USD";

    if (item.currency.toUpperCase() === displayCurrency.toUpperCase()) {
      return item.amount;
    }

    const rate = rates[item.currency.toUpperCase()];

    if (
      typeof rate !== "number" ||
      !Number.isFinite(rate) ||
      rate <= 0
    ) {
      return null;
    }

    return Number((item.amount / rate).toFixed(2));
  }

  if (loading) {
    return <main style={{ padding: "40px" }}>Loading transportation...</main>;
  }

  return (
    <main style={containerStyle}>
      <button onClick={() => router.push("/itineraries/itineraries")}>
        ← Back to Itineraries
      </button>

      <h1 style={{ fontSize: "30px", marginTop: "24px" }}>
        Transportation Costs
      </h1>

      <p style={{ color: "#666" }}>
        Manage transportation expenses between itinerary cities.
      </p>

      <p style={{ color: "#666", fontSize: "13px" }}>
        Exchange rates last updated:{" "}
        {rateFetchedAt
          ? new Date(rateFetchedAt).toLocaleString()
          : "Date unavailable"}
      </p>

      {error && <p style={{ color: "red" }}>{error}</p>}
      {message && <p style={{ color: "green" }}>{message}</p>}

      {!itinerary?.days.length ? (
        <section style={sectionStyle}>
          Add itinerary days before recording transportation costs.
        </section>
      ) : (
        <>
          <section style={sectionStyle}>
            <h2>{editingId ? "Edit Transport Cost" : "Add Transport Cost"}</h2>

            <form onSubmit={saveTransport}>
              <label>Transport Mode</label>
              <input
                type="text"
                value={mode}
                onChange={(event) => setMode(event.target.value)}
                placeholder="Flight, Train, Bus, or Car"
                required
                style={inputStyle}
              />

              <label>Itinerary Day</label>
              <select
                value={dayNumber}
                onChange={(event) => setDayNumber(event.target.value)}
                style={inputStyle}
              >
                {itinerary.days.map((day) => (
                  <option key={day.dayNumber} value={day.dayNumber}>
                    Day {day.dayNumber} – {day.city}
                  </option>
                ))}
              </select>

              <label>Departure City</label>
              <select
                value={fromCity}
                onChange={(event) => setFromCity(event.target.value)}
                style={inputStyle}
              >
                {renderCityOptions(fromCity)}
              </select>

              <label>Destination City</label>
              <select
                value={toCity}
                onChange={(event) => setToCity(event.target.value)}
                style={inputStyle}
              >
                {renderCityOptions(toCity)}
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
                {CURRENCIES.map((code) => (
                  <option key={code} value={code}>{code}</option>
                ))}
              </select>

              <button type="submit" disabled={saving}>
                {saving ? "Saving..." : editingId ? "Save Changes" : "Add Cost"}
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
            <h2>Transportation Records</h2>

            {!itinerary.transportCosts.length ? (
              <p>No transportation costs have been added.</p>
            ) : (
              itinerary.transportCosts.map((item) => {
                const converted = convertAmount(item);

                return (
                  <article key={item._id} style={entryStyle}>
                    <h3>
                      {item.fromCity} → {item.toCity}
                    </h3>
                    <p>
                      <strong>Mode:</strong> {item.mode}
                    </p>
                    <p>Day {item.dayNumber}</p>
                    <p>
                      Original cost: {item.amount} {item.currency}
                    </p>

                    {converted !== null ? (
                      <p>
                        Converted cost: {converted.toFixed(2)}{" "}
                        {itinerary.displayCurrency}
                      </p>
                    ) : (
                      <p>
                        Conversion rate unavailable. Check the exchange-rate
                        response.
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={() => editTransport(item)}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => deleteTransport(item._id)}
                      style={{ marginLeft: "10px" }}
                    >
                      Delete
                    </button>
                  </article>
                );
              })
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