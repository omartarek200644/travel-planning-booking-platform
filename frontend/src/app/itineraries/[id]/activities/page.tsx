"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

// Uploaded images are served from the backend root (not /api).
const BACKEND_ORIGIN = API_URL.replace(/\/api\/?$/, "");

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
  city: string;
  activities: Activity[];
};

export default function ActivityManagementPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [days, setDays] = useState<ItineraryDay[]>([]);
  const [selectedDay, setSelectedDay] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [time, setTime] = useState("");
  const [cost, setCost] = useState("0");
  const [editingId, setEditingId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadDays = useCallback(async () => {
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

      const itineraryDays = (data.days || []).map(
        (day: ItineraryDay) => ({
          ...day,
          activities: day.activities || [],
        })
      );

      setDays(itineraryDays);

      setSelectedDay((current) => {
        if (itineraryDays.some((day: ItineraryDay) => day._id === current)) {
          return current;
        }

        return itineraryDays[0]?._id || "";
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) loadDays();
  }, [id, loadDays]);

  const currentDay = days.find((day) => day._id === selectedDay);

  function resetForm() {
    setName("");
    setDescription("");
    setTime("");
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
      name: name.trim(),
      description: description.trim(),
      time: time.trim() || undefined,
      cost: Number(cost),
    };

    try {
      const url = editingId
        ? `${API_URL}/itineraries/${id}/days/${selectedDay}/activities/${editingId}`
        : `${API_URL}/itineraries/${id}/days/${selectedDay}/activities`;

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
    setName(activity.name || "");
    setDescription(activity.description || "");
    setTime(activity.time || "");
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
        `${API_URL}/itineraries/${id}/days/${selectedDay}/activities/${activityId}`,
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

  async function uploadImage(activityId: string, file: File) {
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setError("Only JPG and PNG images are allowed.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must not exceed 5 MB.");
      return;
    }

    const activity = currentDay?.activities.find(
      (item) => item._id === activityId
    );

    if ((activity?.images?.length ?? 0) >= 5) {
      setError("An activity can have a maximum of 5 images.");
      return;
    }

    const formData = new FormData();
    formData.append("image", file);

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API_URL}/itineraries/${id}/days/${selectedDay}/activities/${activityId}/images`,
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

  function getImageName(imageUrl: string) {
    const cleanUrl = imageUrl.split("?")[0].split("#")[0];
    const encodedName = cleanUrl.split("/").pop();

    if (!encodedName) {
      throw new Error("Unable to identify the image filename.");
    }

    return decodeURIComponent(encodedName);
  }

  async function deleteImage(activityId: string, imageUrl: string) {
    if (!window.confirm("Are you sure you want to delete this image?")) {
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const imageName = getImageName(imageUrl);

      const response = await fetch(
        `${API_URL}/itineraries/${id}/days/${selectedDay}/activities/${activityId}/images/${encodeURIComponent(imageName)}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error(await response.text() || "Unable to delete image.");
      }

      setMessage("Image deleted successfully.");
      await loadDays();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete image."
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
      <button onClick={() => router.push("/itineraries/itineraries")}>
        ← Back to Itineraries
      </button>

      <h1 style={{ fontSize: "28px", marginTop: "24px" }}>
        Activity Management
      </h1>

      <p style={{ color: "#666" }}>
        Add activities, edit details, delete activities, and manage images.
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
              <label>Activity Name</label>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                style={inputStyle}
              />

              <label>Description *</label>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                required
                maxLength={1000}
                rows={3}
                style={inputStyle}
              />

              <label>Time</label>
              <input
                type="text"
                value={time}
                onChange={(event) => setTime(event.target.value)}
                placeholder="Example: 10:30 AM"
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
                  <h3>{activity.name}</h3>

                  <p>{activity.description}</p>

                  {activity.time && (
                    <p>
                      <strong>Time:</strong> {activity.time}
                    </p>
                  )}

                  <p>
                    <strong>Cost:</strong> {activity.cost ?? 0}
                  </p>

                  {activity.images && activity.images.length > 0 && (
                    <div style={{ marginTop: "15px" }}>
                      <strong>Activity Images</strong>

                      {activity.images.map((image, index) => (
                        <div
                          key={`${image}-${index}`}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "12px",
                            marginTop: "10px",
                            flexWrap: "wrap",
                          }}
                        >
                          <a
                            href={`${BACKEND_ORIGIN}${image}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            View Image {index + 1}
                          </a>

                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => deleteImage(activity._id, image)}
                          >
                            Delete Image
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div
                    style={{
                      display: "flex",
                      gap: "10px",
                      marginTop: "15px",
                      flexWrap: "wrap",
                    }}
                  >
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => editActivity(activity)}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => deleteActivity(activity._id)}
                    >
                      Delete Activity
                    </button>

                    <label style={{ cursor: "pointer" }}>
                      Upload Image
                      <input
                        type="file"
                        accept="image/jpeg,image/png"
                        disabled={saving || (activity.images?.length ?? 0) >= 5}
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
                    JPG/PNG images only. Maximum file size: 5 MB per image.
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