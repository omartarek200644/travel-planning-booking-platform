"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import CountryPicker, { CountryOption } from "@/components/CountryPicker";

const CURRENCIES = ["EGP", "USD", "EUR", "GBP", "AED"];

type Itinerary = {
  title: string;
  description?: string;
  country?: string;
  countries?: string[];
  startDate: string;
  displayCurrency?: string;
  isPublic?: boolean;
};

export default function EditItineraryPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [countryOptions, setCountryOptions] = useState<CountryOption[]>([]);
  const [countries, setCountries] = useState<string[]>([]);
  const [startDate, setStartDate] = useState("");
  const [displayCurrency, setDisplayCurrency] = useState("EGP");
  const [isPublic, setIsPublic] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;

    let cancelled = false;

    (async () => {
      try {
        const [data, options] = await Promise.all([
          apiFetch<Itinerary>(`/itineraries/${id}`),
          apiFetch<CountryOption[]>("/itineraries/countries"),
        ]);

        if (cancelled) return;

        setCountryOptions(options);
        setTitle(data.title || "");
        setDescription(data.description || "");
        setCountries(
          data.countries?.length ? data.countries : data.country ? [data.country] : []
        );
        setStartDate(
          data.startDate ? new Date(data.startDate).toISOString().split("T")[0] : ""
        );
        setDisplayCurrency(data.displayCurrency || "EGP");
        setIsPublic(Boolean(data.isPublic));
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unable to load this itinerary.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (countries.length === 0) {
      setError("Select at least one country.");
      return;
    }

    setSaving(true);

    try {
      await apiFetch(`/itineraries/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: title.trim(),
          description,
          countries,
          startDate,
          displayCurrency,
          isPublic,
        }),
      });

      router.push(`/itineraries/${id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <main style={{ padding: "40px" }}>Loading itinerary...</main>;
  }

  if (error && !title) {
    return (
      <main style={{ padding: "40px" }}>
        <p style={{ color: "red" }}>{error}</p>
        <button onClick={() => router.push("/itineraries/itineraries")}>
          Back to itineraries
        </button>
      </main>
    );
  }

  const currencyOptions = CURRENCIES.includes(displayCurrency)
    ? CURRENCIES
    : [displayCurrency, ...CURRENCIES];

  return (
    <main style={{ maxWidth: "700px", margin: "40px auto", padding: "24px" }}>
      <h1 style={{ fontSize: "28px", fontWeight: "bold" }}>Edit Itinerary</h1>

      <p style={{ color: "#666", marginBottom: "24px" }}>Update your itinerary details.</p>

      <form onSubmit={handleSubmit}>
        <label>Itinerary Title</label>
        <input
          name="title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          required
          minLength={1}
          maxLength={100}
          style={inputStyle}
        />

        <label>Description</label>
        <textarea
          name="description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={2000}
          rows={4}
          style={inputStyle}
        />

        <label>Countries</label>
        <div style={{ marginTop: "8px", marginBottom: "18px" }}>
          <CountryPicker
            options={countryOptions}
            selected={countries}
            onChange={setCountries}
          />
        </div>

        <label>Start Date</label>
        <input
          type="date"
          name="startDate"
          value={startDate}
          onChange={(event) => setStartDate(event.target.value)}
          required
          style={inputStyle}
        />

        <label>Currency</label>
        <select
          name="displayCurrency"
          value={displayCurrency}
          onChange={(event) => setDisplayCurrency(event.target.value)}
          style={inputStyle}
        >
          {currencyOptions.map((code) => (
            <option key={code} value={code}>
              {code}
            </option>
          ))}
        </select>

        <label style={{ display: "flex", alignItems: "center", gap: "10px", margin: "16px 0" }}>
          <input
            type="checkbox"
            name="isPublic"
            checked={isPublic}
            onChange={(event) => setIsPublic(event.target.checked)}
          />
          Make this itinerary public
        </label>

        {error && <p style={{ color: "red", marginBottom: "16px" }}>{error}</p>}

        <div style={{ display: "flex", gap: "12px" }}>
          <button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save Changes"}
          </button>

          <button type="button" onClick={() => router.push(`/itineraries/${id}`)}>
            Cancel
          </button>
        </div>
      </form>
    </main>
  );
}

const inputStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  padding: "10px",
  marginTop: "8px",
  marginBottom: "18px",
  border: "1px solid #ccc",
  borderRadius: "6px",
};