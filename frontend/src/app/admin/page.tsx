import Link from 'next/link';

const SECTIONS = [
  {
    href: '/admin/accounts',
    title: 'Accounts',
    description: 'Search users and moderators, suspend or reactivate accounts, reset passwords.',
  },
  {
    href: '/admin/hotels',
    title: 'Hotels',
    description: 'Create hotel profiles, assign moderators, deactivate or reactivate hotels.',
  },
  {
    href: '/admin/airlines',
    title: 'Airlines',
    description: 'Create airline profiles and deactivate or reactivate them.',
  },
  {
    href: '/admin/airports',
    title: 'Airports',
    description: 'Add airports with an IATA code and time zone so flights can use them.',
  },
  {
    href: '/admin/bookings',
    title: 'Bookings',
    description: 'View and filter every platform booking.',
  },
  {
    href: '/admin/audit-logs',
    title: 'Audit Logs',
    description: 'Review administrative actions taken on the platform.',
  },
  {
    href: '/admin/reports',
    title: 'Content Reports',
    description: 'Review user reports and moderate content.',
  },
];

export default function AdminDashboard() {
  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold">Admin Dashboard</h1>
        <p className="mt-2 text-slate-600">
          Manage accounts, hotels, airlines, airports, bookings, audit logs and content reports from one place.
        </p>
      </header>

      <section className="grid gap-6 md:grid-cols-3">
        {SECTIONS.map((section) => (
          <Link
            key={section.href}
            href={section.href}
            className="group rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-500 hover:shadow-md"
          >
            <h2 className="text-xl font-semibold group-hover:text-blue-700">{section.title}</h2>
            <p className="mt-2 text-slate-600">{section.description}</p>
            <span className="mt-4 inline-block text-sm font-semibold text-blue-600">Open</span>
          </Link>
        ))}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold">Quick steps</h2>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-slate-700">
          <li>Open Accounts to create moderators or suspend users.</li>
          <li>Open Hotels and Airlines to manage providers.</li>
          <li>Open Airports to add the airports flights can use.</li>
          <li>Open Bookings to review platform bookings.</li>
          <li>Open Content Reports to handle flagged content.</li>
          <li>Open Audit Logs to check what admins changed.</li>
        </ol>
      </section>
    </div>
  );
}