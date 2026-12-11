"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

interface Itinerary {
  _id: string;
  title: string;
  country?: string;
  destination?: string;
  startDate?: string;
  endDate?: string;
  isPublic?: boolean;
  updatedAt?: string;
  days?: {
    _id: string;
    dayNumber: number;
    city?: string;
  }[];
}

export default function ItinerariesPage() {
  const [itineraries, setItineraries] = useState<Itinerary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadItineraries = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API_URL}/api/itineraries`, {
        method: "GET",
        credentials: "include",
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error("Please log in to view your itineraries.");
        }

        throw new Error("Failed to load itineraries.");
      }

      const result = await response.json();

      const data = Array.isArray(result)
        ? result
        : result.data ?? result.itineraries ?? [];

      setItineraries(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadItineraries();
  }, [loadItineraries]);

  async function deleteItinerary(itineraryId: string) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this itinerary? This action cannot be undone."
    );

    if (!confirmed) return;

    setDeletingId(itineraryId);
    setError("");

    try {
      const response = await fetch(
        `${API_URL}/api/itineraries/${itineraryId}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error(
          (await response.text()) || "Failed to delete itinerary."
        );
      }

      setItineraries((current) =>
        current.filter((trip) => trip._id !== itineraryId)
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete itinerary."
      );
    } finally {
      setDeletingId(null);
    }
  }

  function formatDate(date?: string) {
    if (!date) return "Not specified";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "Not specified";
    }

    return parsedDate.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  return (
    <main className="min-h-screen bg-gray-50 px-6 py-10">
      <div className="mx-auto max-w-6xl">
        <header className="mb-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-blue-600">
              Travel Planner
            </p>

            <h1 className="text-3xl font-bold text-gray-900">
              My Itineraries
            </h1>

            <p className="mt-2 text-gray-600">
              Plan your trips and organize your travel experiences.
            </p>
          </div>

          <Link
            href="/itineraries/new"
            className="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700"
          >
            + Create Itinerary
          </Link>
        </header>

        {!loading && error && itineraries.length === 0 && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6">
            <p className="font-semibold text-red-700">{error}</p>

            <button
              onClick={loadItineraries}
              className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-white hover:bg-red-700"
            >
              Try Again
            </button>
          </div>
        )}

        {!loading && error && itineraries.length > 0 && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            {error}
          </div>
        )}

        {loading && (
          <div className="rounded-xl bg-white p-10 text-center shadow">
            <p className="text-gray-600">
              Loading your itineraries...
            </p>
          </div>
        )}

        {!loading && !error && itineraries.length === 0 && (
          <div className="rounded-xl border border-dashed border-gray-300 bg-white px-6 py-16 text-center">
            <div className="mb-4 text-5xl">✈️</div>

            <h2 className="text-xl font-bold text-gray-900">
              No itineraries yet
            </h2>

            <p className="mt-3 text-gray-500">
              Start planning your next adventure!
            </p>

            <Link
              href="/itineraries/new"
              className="mt-6 inline-block rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700"
            >
              Create Your First Trip
            </Link>
          </div>
        )}

        {!loading && itineraries.length > 0 && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {itineraries.map((trip) => (
              <article
                key={trip._id}
                className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition hover:shadow-md"
              >
                <div className="flex h-36 items-center justify-center bg-gradient-to-r from-blue-500 to-indigo-600">
                  <span className="text-5xl">🌍</span>
                </div>

                <div className="p-5">
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                    {trip.isPublic ? "Public" : "Private"}
                  </span>

                  <h2 className="mt-4 text-xl font-bold text-gray-900">
                    {trip.title}
                  </h2>

                  <p className="mt-2 text-sm text-gray-500">
                    📍 {trip.destination || trip.country || "Destination not specified"}
                  </p>

                  <p className="mt-2 text-sm text-gray-500">
                    📅 {formatDate(trip.startDate)}
                    {trip.endDate && ` - ${formatDate(trip.endDate)}`}
                  </p>

                  <p className="mt-2 text-sm text-gray-500">
                    🗓 {trip.days?.length ?? 0} days
                  </p>

                  <Link
                    href={`/itineraries/${trip._id}`}
                    className="mt-5 block rounded-lg border border-blue-600 px-4 py-2 text-center font-semibold text-blue-600 hover:bg-blue-600 hover:text-white"
                  >
                    View Itinerary
                  </Link>

                  <button
                    type="button"
                    disabled={deletingId === trip._id}
                    onClick={() => deleteItinerary(trip._id)}
                    className="mt-3 w-full rounded-lg bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {deletingId === trip._id
                      ? "Deleting..."
                      : "Delete Itinerary"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}