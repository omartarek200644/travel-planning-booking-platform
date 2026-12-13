"use client";

import { useMemo, useState } from "react";

export type CountryOption = { name: string; code: string };

type Props = {
  options: CountryOption[];
  selected: string[];
  onChange: (next: string[]) => void;
};

export default function CountryPicker({ options, selected, onChange }: Props) {
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.name.toLowerCase().includes(q)) : options;
  }, [options, query]);

  function toggle(name: string) {
    onChange(
      selected.includes(name)
        ? selected.filter((item) => item !== name)
        : [...selected, name]
    );
  }

  return (
    <div>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search countries"
        aria-label="Search countries"
        className="mb-3 w-full rounded-lg border border-gray-300 px-4 py-2 outline-none focus:border-blue-500"
      />

      <div
        role="group"
        aria-label="Countries"
        className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3"
      >
        {visible.map((option) => {
          const isOn = selected.includes(option.name);

          return (
            <button
              key={option.code}
              type="button"
              aria-pressed={isOn}
              onClick={() => toggle(option.name)}
              className={`flex items-center gap-2 rounded-lg border px-3 py-3 text-left text-sm font-medium transition ${
                isOn
                  ? "border-blue-600 bg-blue-50 text-blue-800"
                  : "border-gray-300 bg-white text-gray-700 hover:border-gray-400"
              }`}
            >
              <span
                aria-hidden="true"
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border text-xs ${
                  isOn
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-gray-400 bg-white"
                }`}
              >
                {isOn ? "✓" : ""}
              </span>
              {option.name}
            </button>
          );
        })}
      </div>

      {visible.length === 0 && (
        <p className="mt-2 text-sm text-gray-500">
          No countries match &quot;{query}&quot;.
        </p>
      )}

      <p className="mt-3 text-sm text-gray-600">
        {selected.length === 0
          ? "No countries selected yet."
          : `Selected (${selected.length}): ${selected.join(", ")}`}
      </p>
    </div>
  );
}