
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

type Itinerary = {
  title: string;
  description?: string;
  country: string;
  startDate: string;
  displayCurrency?: string;
  isPublic?: boolean;
};

export default function EditItineraryPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [formData, setFormData] = useState<Itinerary>({
    title: "",
    description: "",
    country: "",
    startDate: "",
    displayCurrency: "USD",
    isPublic: false,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function fetchItinerary() {
      try {
        const response = await fetch(
          `${API_URL}/api/itineraries/${id}`,
          { credentials: "include" }
        );

        if (!response.ok) {
          throw new Error("Unable to load this itinerary.");
        }

        const data = await response.json();

        setFormData({
          title: data.title || "",
          description: data.description || "",
          country: data.country || "",
          startDate: data.startDate
            ? new Date(data.startDate).toISOString().split("T")[0]
            : "",
          displayCurrency: data.displayCurrency || "USD",
          isPublic: Boolean(data.isPublic),
        });
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Something went wrong."
        );
      } finally {
        setLoading(false);
      }
    }

    if (id) {
      fetchItinerary();
    }
  }, [id]);

  function handleChange(
    event: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) {
    const { name, value, type } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]:
        type === "checkbox"
          ? (event.target as HTMLInputElement).checked
          : value,
    }));
  }

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setError("");
    setSaving(true);

    try {
      const response = await fetch(
        `${API_URL}/api/itineraries/${id}`,
        {
          method: "PATCH",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(formData),
        }
      );

      if (!response.ok) {
        const message = await response.text();
        throw new Error(message || "Failed to update itinerary.");
      }

      router.push("/itineraries");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <main style={{ padding: "40px" }}>Loading itinerary...</main>;
  }

  if (error && !formData.title) {
    return (
      <main style={{ padding: "40px" }}>
        <p style={{ color: "red" }}>{error}</p>
        <button onClick={() => router.push("/itineraries")}>
          Back to itineraries
        </button>
      </main>
    );
  }

  return (
    <main
      style={{
        maxWidth: "700px",
        margin: "40px auto",
        padding: "24px",
      }}
    >
      <h1 style={{ fontSize: "28px", fontWeight: "bold" }}>
        Edit Itinerary
      </h1>

      <p style={{ color: "#666", marginBottom: "24px" }}>
        Update your itinerary details.
      </p>

      <form onSubmit={handleSubmit}>
        <label>Itinerary Title</label>
        <input
          name="title"
          value={formData.title}
          onChange={handleChange}
          required
          minLength={1}
          maxLength={120}
          style={inputStyle}
        />

        <label>Description</label>
        <textarea
          name="description"
          value={formData.description}
          onChange={handleChange}
          maxLength={2000}
          rows={4}
          style={inputStyle}
        />

        <label>Country</label>
        <input
          name="country"
          value={formData.country}
          onChange={handleChange}
          required
          minLength={2}
          maxLength={80}
          style={inputStyle}
        />

        <label>Start Date</label>
        <input
          type="date"
          name="startDate"
          value={formData.startDate}
          onChange={handleChange}
          required
          style={inputStyle}
        />

        <label>Display Currency</label>
        <input
          name="displayCurrency"
          value={formData.displayCurrency}
          onChange={handleChange}
          maxLength={3}
          pattern="[A-Za-z]{3}"
          placeholder="USD"
          style={inputStyle}
        />

        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            margin: "16px 0",
          }}
        >
          <input
            type="checkbox"
            name="isPublic"
            checked={Boolean(formData.isPublic)}
            onChange={handleChange}
          />
          Make this itinerary public
        </label>

        {error && (
          <p style={{ color: "red", marginBottom: "16px" }}>
            {error}
          </p>
        )}

        <div style={{ display: "flex", gap: "12px" }}>
          <button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save Changes"}
          </button>

          <button
            type="button"
            onClick={() => router.push("/itineraries")}
          >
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
