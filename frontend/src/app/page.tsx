import Link from 'next/link';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <section className="py-20 px-4">
        <div className="container mx-auto max-w-4xl text-center">
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white mb-6">
            Plan Your Perfect Trip
          </h1>
          <p className="text-xl text-gray-600 dark:text-gray-300 mb-10 max-w-2xl mx-auto">
            Search flights, book hotels, create itineraries, and share your travel experiences — all in one platform.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href="/flights"
              className="inline-flex items-center justify-center px-8 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors"
            >
              Search Flights
            </Link>
            <Link
              href="/hotels"
              className="inline-flex items-center justify-center px-8 py-3 bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white font-semibold rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
            >
              Browse Hotels
            </Link>
          </div>
        </div>
      </section>

      <section className="py-16 px-4 bg-white dark:bg-gray-800">
        <div className="container mx-auto max-w-6xl">
          <h2 className="text-3xl font-bold text-center text-gray-900 dark:text-white mb-12">
            Features
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="p-6 rounded-lg bg-gray-50 dark:bg-gray-900">
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-3">Flight Booking</h3>
              <p className="text-gray-600 dark:text-gray-300">
                Search and book flights with advanced filters, sorting, and real-time availability.
              </p>
            </div>
            <div className="p-6 rounded-lg bg-gray-50 dark:bg-gray-900">
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-3">Hotel Reservations</h3>
              <p className="text-gray-600 dark:text-gray-300">
                Find and reserve hotels with detailed room options, amenities, and reviews.
              </p>
            </div>
            <div className="p-6 rounded-lg bg-gray-50 dark:bg-gray-900">
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-3">Itinerary Planning</h3>
              <p className="text-gray-600 dark:text-gray-300">
                Create day-by-day itineraries with activities, budgets, and drag-to-reorder days.
              </p>
            </div>
            <div className="p-6 rounded-lg bg-gray-50 dark:bg-gray-900">
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-3">Travel Blog</h3>
              <p className="text-gray-600 dark:text-gray-300">
                Share your experiences, read travel stories, and connect with other travelers.
              </p>
            </div>
            <div className="p-6 rounded-lg bg-gray-50 dark:bg-gray-900">
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-3">Budget Tracking</h3>
              <p className="text-gray-600 dark:text-gray-300">
                Plan and track your trip expenses with multi-currency support and exchange rates.
              </p>
            </div>
            <div className="p-6 rounded-lg bg-gray-50 dark:bg-gray-900">
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-3">Secure Payments</h3>
              <p className="text-gray-600 dark:text-gray-300">
                Stripe-powered checkout with hold system, policy acceptance, and refund tracking.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}