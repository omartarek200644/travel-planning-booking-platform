// backend/scripts/reset-seed.js
// Removes what the seed scripts created and restores the test travelers to their seeded status.
// Does NOT touch reference data (airports, cities, countries, currencies).
// Dry run (default):  node scripts\reset-seed.js
// Actually delete:    node scripts\reset-seed.js --yes
require('dotenv').config();
const mongoose = require('mongoose');

const CONFIRM = process.argv.includes('--yes');

// Only the accounts and flights created by our seed scripts, with the status each one is seeded with.
const SEEDED_USERS = [
  { email: 'traveler@test.com', status: 'active' },     // U1
  { email: 'traveler2@test.com', status: 'active' },    // U2
  { email: 'traveler3@test.com', status: 'suspended' }, // U3 stays suspended after reset
  { email: 'traveler4@test.com', status: 'active' },    // U4 (its lock is cleared here; the re-apply script re-locks it)
  { email: 'traveler5@test.com', status: 'active' },    // U5
  { email: 'traveler6@test.com', status: 'active' },    // U6
];
const SEEDED_EMAILS = SEEDED_USERS.map((u) => u.email);

const SEEDED_FLIGHT_NUMBERS = [
  'SD101', 'SD102', 'SD103', 'SD104', 'SD105', 'SD106', 'SD107',
  'S2201', 'S2202', 'S2203',
  'S4301',
];

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;

  const users = await db
    .collection('users')
    .find({ email: { $in: SEEDED_EMAILS } }, { projection: { _id: 1, email: 1 } })
    .toArray();
  const userIds = users.map((u) => u._id);

  const counts = {
    policyAcceptances: await db.collection('policyacceptances').countDocuments({ userId: { $in: userIds } }),
    bookings: await db.collection('flightbookings').countDocuments({ userId: { $in: userIds } }),
    flights: await db.collection('flights').countDocuments({ flightNumber: { $in: SEEDED_FLIGHT_NUMBERS } }),
    users: users.length,
  };

  console.log(`${CONFIRM ? 'Deleting' : 'Would delete'}:`);
  console.log(`  policy acceptances : ${counts.policyAcceptances}`);
  console.log(`  bookings           : ${counts.bookings}`);
  console.log(`  flights            : ${counts.flights} (${SEEDED_FLIGHT_NUMBERS.join(', ')})`);
  console.log(`  users restored     : ${counts.users} (${SEEDED_EMAILS.join(', ')})`);

  if (!CONFIRM) {
    console.log('\nDry run only. Add --yes to delete.');
    await mongoose.disconnect();
    return;
  }

  // Order matters: remove the things that point at flights and users first.
  await db.collection('policyacceptances').deleteMany({ userId: { $in: userIds } });
  await db.collection('flightbookings').deleteMany({ userId: { $in: userIds } });
  await db.collection('flights').deleteMany({ flightNumber: { $in: SEEDED_FLIGHT_NUMBERS } });

  // Put each traveler back to its seeded status, and clear locks, failed logins and sessions.
  for (const u of users) {
    const seeded = SEEDED_USERS.find((s) => s.email === u.email);
    await db.collection('users').updateOne(
      { _id: u._id },
      {
        $set: {
          status: seeded.status,
          failedLoginAttempts: 0,
          lockedUntil: null,
          lastActivityAt: null,
          refreshTokenHash: null,
          updatedAt: new Date(),
        },
      },
    );
  }

  console.log('\nReset done.');
  console.log('Note: Stripe test payments are not refunded or deleted. They stay in the Stripe test dashboard.');
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err.message);
  await mongoose.disconnect();
  process.exit(1);
});