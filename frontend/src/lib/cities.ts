export type CityOption = {
  name: string;
  countryCode: string;
  countryName: string;
};

// Cities in the given countries (by country name). With no countries, returns all cities.
export async function fetchCityOptions(
  apiUrl: string,
  countries: string[]
): Promise<CityOption[]> {
  const query =
    countries.length > 0
      ? `?countries=${encodeURIComponent(countries.join(","))}`
      : "";

  const response = await fetch(`${apiUrl}/reference-data/cities${query}`, {
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error("Could not load the city list.");
  }

  return response.json();
}

// "Paris, France"
export function cityLabel(city: CityOption): string {
  return city.countryName ? `${city.name}, ${city.countryName}` : city.name;
}

// Adds a saved city to the list if it is no longer in the options,
// so an existing day or cost still shows its value.
export function withCurrentCity(
  options: CityOption[],
  current: string
): CityOption[] {
  if (!current || options.some((option) => option.name === current)) {
    return options;
  }

  return [{ name: current, countryCode: "", countryName: "" }, ...options];
}