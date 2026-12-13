"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import CountryPicker, { CountryOption } from "@/components/CountryPicker";

// The list page lives at /itineraries/itineraries.
const LIST_PATH = "/itineraries/itineraries";
const CURRENCIES = ["EGP", "USD", "EUR", "GBP", "AED"];

export default function CreateItineraryPage() {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [countryOptions, setCountryOptions] = useState<CountryOption[]>([]);
  const [countries, setCountries] = useState<string[]>([]);
  const [startDate, setStartDate] = useState("");
  const [displayCurrency, setDisplayCurrency] = useState("EGP");
  const [isPublic, setIsPublic] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<CountryOption[]>("/itineraries/countries")
      .then((list) => setCountryOptions(list))
      .catch(() => setError("Could not load the country list."));
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (!title.trim() || !startDate) {
      setError("Please enter a title and a start date.");
      return;
    }

    if (countries.length === 0) {
      setError("Select at least one country.");
      return;
    }

    try {
      setLoading(true);

      await apiFetch("/itineraries", {
        method: "POST",
        body: JSON.stringify({
          title: title.trim(),
          countries,
          startDate,
          displayCurrency,
          isPublic,
        }),
      });

      router.push(LIST_PATH);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-gray-50 px-6 py-12">
      <div className="mx-auto max-w-2xl">
        <Link href={LIST_PATH} className="text-sm font-semibold text-blue-600 hover:underline">
          ← Back to My Itineraries
        </Link>

        <div className="mt-6 rounded-2xl bg-white p-8 shadow-sm">
          <h1 className="text-3xl font-bold text-gray-900">Create New Itinerary</h1>

          <p className="mt-2 text-gray-500">Start planning your next travel adventure.</p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-6">
            <div>
              <label htmlFor="title" className="mb-2 block font-semibold text-gray-700">
                Trip Title *
              </label>

              <input
                id="title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Example: Summer Vacation"
                maxLength={100}
                required
                className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-blue-500"
              />
              <p className="mt-1 text-xs text-gray-500">Up to 100 characters.</p>
            </div>

            <div>
              <span className="mb-2 block font-semibold text-gray-700">Countries *</span>

              <CountryPicker
                options={countryOptions}
                selected={countries}
                onChange={setCountries}
              />
            </div>

            <div>
              <label htmlFor="startDate" className="mb-2 block font-semibold text-gray-700">
                Start Date *
              </label>

              <input
                id="startDate"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label htmlFor="currency" className="mb-2 block font-semibold text-gray-700">
                Currency
              </label>

              <select
                id="currency"
                value={displayCurrency}
                onChange={(e) => setDisplayCurrency(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-blue-500"
              >
                {CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-gray-500">
                Budgets are shown in this currency. Default is EGP.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <input
                id="isPublic"
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="h-5 w-5 accent-blue-600"
              />

              <label htmlFor="isPublic" className="text-gray-700">
                Make this itinerary public
              </label>
            </div>

            {error && (
              <div role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="flex flex-wrap gap-4">
              <button
                type="submit"
                disabled={loading}
                className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {loading ? "Creating..." : "Create Itinerary"}
              </button>

              <Link
                href={LIST_PATH}
                className="rounded-lg border border-gray-300 px-6 py-3 font-semibold text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </Link>
            </div>
          </form>
        </div>
      </div>
    </main>
  );
}