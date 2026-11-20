# Member 5 – Itinerary backend correction package

This package updates the existing `backend/src/itineraries/` files on your current feature branch. It does not create a new branch.

## Included corrections
- Every newly added itinerary day must have a city. The city is validated against the predefined `City` reference-data collection.
- A maximum of 60 days is enforced when adding a day.
- Each day supports optional notes (up to 1,000 characters).
- Existing Step 2 delete/reorder logic continues to renumber days and recalculate dates from the itinerary start date.
- The ItinerariesModule imports ReferenceDataModule so the service can validate predefined cities.

## Upload locations
Replace/add these files in GitHub under `backend/src/itineraries/`:
- `itineraries.service.ts`
- `itineraries.module.ts`
- `schemas/itinerary.schema.ts`
- `dto/create-day.dto.ts`
- `dto/update-day.dto.ts`
- `itineraries.controller.ts` is included unchanged from Step 2 for convenience; do not overwrite if your GitHub version has later changes.

Keep `dto/reorder-days.dto.ts` as currently committed; it is included unchanged.

## Important notes
1. The API expects the city name to match one of the seeded reference cities (currently Cairo, Alexandria, Paris, London, New York, Dubai in the source repository). The frontend should obtain the selectable cities from the reference-data API, not let users type arbitrary city names.
2. This validates city names, not a country/city pairing, because the current itinerary `country` field in the existing DTO/schema does not establish a reliable country-code relationship.
3. Deletion confirmation is normally a frontend confirmation dialog before calling the DELETE endpoint; the backend cannot confirm a user's dialog.
4. This package has not been compiled or tested against your live GitHub branch. After uploading, the backend should be built/tested by the team.
