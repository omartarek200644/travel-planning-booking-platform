
"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

type Activity = {
  _id: string;
  title: string;
  description?: string;
  cost?: number;
  images?: string[];
};

type ItineraryDay = {
  _id: string;
  dayNumber: number;
  city: string;
  activities: Activity[];
};

export default function ActivityManagementPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [days, setDays] = useState<ItineraryDay[]>([]);
  const [selectedDay, setSelectedDay] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [cost, setCost] = useState("0");
  const [editingId, setEditingId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadDays = useCallback(async () => {
    try {
      const response = await fetch(
        `${API_URL}/api/itineraries/${id}`,
        { credentials: "include" }
      );

      if (!response.ok) {
        throw new Error("Unable to load itinerary.");
      }

      const data = await response.json();
      const itineraryDays = (data.days || []).map(
        (day: ItineraryDay) => ({
          ...day,
          activities: day.activities || [],
        })
      );

      setDays(itineraryDays);

      if (!selectedDay && itineraryDays.length > 0) {
        setSelectedDay(itineraryDays[0]._id);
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
    if (id) loadDays();
  }, [id, loadDays]);

  const currentDay = days.find((day) => day._id === selectedDay);

  function resetForm() {
    setTitle("");
    setDescription("");
    setCost("0");
    setEditingId("");
  }

  async function saveActivity(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedDay) {
      setError("Please select an itinerary day first.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    const payload = {
      title,
      description,
      cost: Number(cost),
    };

    try {
      const url = editingId
        ? `${API_URL}/api/itineraries/${id}/days/${selectedDay}/activities/${editingId}`
        : `${API_URL}/api/itineraries/${id}/days/${selectedDay}/activities`;

      const response = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(await response.text() || "Unable to save activity.");
      }

      resetForm();
      setMessage("Activity saved successfully.");
      await loadDays();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  function editActivity(activity: Activity) {
    setEditingId(activity._id);
    setTitle(activity.title || "");
    setDescription(activity.description || "");
    setCost(String(activity.cost ?? 0));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteActivity(activityId: string) {
    if (!window.confirm("Are you sure you want to delete this activity?")) {
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API_URL}/api/itineraries/${id}/days/${selectedDay}/activities/${activityId}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error(await response.text() || "Unable to delete activity.");
      }

      setMessage("Activity deleted successfully.");
      await loadDays();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  async function uploadImage(
    activityId: string,
    file: File
  ) {
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setError("Only JPG and PNG images are allowed.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must not exceed 5 MB.");
      return;
    }

    const formData = new FormData();
    formData.append("image", file);

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API_URL}/api/itineraries/${id}/days/${selectedDay}/activities/${activityId}/images`,
        {
          method: "POST",
          credentials: "include",
          body: formData,
        }
      );

      if (!response.ok) {
        throw new Error(await response.text() || "Image upload failed.");
      }

      setMessage("Image uploaded successfully.");
      await loadDays();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Image upload failed."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <main style={{ padding: "40px" }}>Loading activities...</main>;
  }

  return (
    <main style={containerStyle}>
      <button onClick={() => router.push("/itineraries")}>
        ← Back to Itineraries
      </button>

      <h1 style={{ fontSize: "28px", marginTop: "24px" }}>
        Activity Management
      </h1>

      <p style={{ color: "#666" }}>
        Add activities, edit details, delete activities, and upload images.
      </p>

      {error && <p style={{ color: "red" }}>{error}</p>}
      {message && <p style={{ color: "green" }}>{message}</p>}

      {days.length === 0 ? (
        <section style={sectionStyle}>
          <p>No itinerary days found. Add a day before adding activities.</p>
        </section>
      ) : (
        <>
          <section style={sectionStyle}>
            <h2>Select a Day</h2>

            <select
              value={selectedDay}
              onChange={(event) => {
                setSelectedDay(event.target.value);
                resetForm();
              }}
              style={inputStyle}
            >
              {days.map((day) => (
                <option key={day._id} value={day._id}>
                  Day {day.dayNumber} – {day.city}
                </option>
              ))}
            </select>
          </section>

          <section style={sectionStyle}>
            <h2>{editingId ? "Edit Activity" : "Add New Activity"}</h2>

            <form onSubmit={saveActivity}>
              <label>Activity Title</label>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                required
                style={inputStyle}
              />

              <label>Description</label>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={3}
                style={inputStyle}
              />

              <label>Cost</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={cost}
                onChange={(event) => setCost(event.target.value)}
                style={inputStyle}
              />

              <div style={{ display: "flex", gap: "10px" }}>
                <button type="submit" disabled={saving}>
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Save Changes"
                      : "Add Activity"}
                </button>

                {editingId && (
                  <button type="button" onClick={resetForm}>
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
          </section>

          <section style={sectionStyle}>
            <h2>
              Activities for Day {currentDay?.dayNumber} – {currentDay?.city}
            </h2>

            {!currentDay?.activities.length ? (
              <p>No activities added to this day yet.</p>
            ) : (
              currentDay.activities.map((activity) => (
                <article key={activity._id} style={activityStyle}>
                  <h3>{activity.title}</h3>
                  <p>{activity.description}</p>
                  <p>
                    <strong>Cost:</strong> {activity.cost ?? 0}
                  </p>

                  {activity.images?.map((image, index) => (
                    <a
                      key={`${image}-${index}`}
                      href={image}
                      target="_blank"
                      rel="noreferrer"
                      style={{ marginRight: "10px" }}
                    >
                      View Image {index + 1}
                    </a>
                  ))}

                  <div style={{ display: "flex", gap: "10px", marginTop: "15px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => editActivity(activity)}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => deleteActivity(activity._id)}
                    >
                      Delete
                    </button>

                    <label style={{ cursor: "pointer" }}>
                      Upload Image
                      <input
                        type="file"
                        accept="image/jpeg,image/png"
                        disabled={saving || (activity.images?.length || 0) >= 5}
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) uploadImage(activity._id, file);
                          event.target.value = "";
                        }}
                        style={{ display: "block", marginTop: "5px" }}
                      />
                    </label>
                  </div>

                  <p style={{ fontSize: "12px", color: "#666" }}>
                    Maximum 5 images per activity. JPG/PNG, up to 5 MB each.
                  </p>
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

const activityStyle: React.CSSProperties = {
  padding: "18px 0",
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
