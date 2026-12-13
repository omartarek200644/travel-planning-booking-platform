// backend/scripts/seed-staff.js
// Creates the missing accounts from the Seed List:
//   U7  traveler for admin reset (active, known password)
//   M1  airline moderator assigned to AL1 (code SD)
//   M2  airline moderator assigned to AL2 (code S2)
//   M5  airline moderator assigned to AL4 (code S4), used for the suspension test
// Usage (from the backend folder):  node scripts\seed-staff.js
// Safe to re-run: existing accounts are updated, not duplicated.

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { MongoClient } = require('mongodb');
const bcrypt = require('bcrypt');

const PASSWORD = 'SecurePass123';

const ACCOUNTS = [
  { email: 'traveler7@test.com', firstName: 'Traveler', lastName: 'Seven', role: 'user', airlineCode: null },
  { email: 'airline.m1@test.com', firstName: 'Airline', lastName: 'Moderator M1', role: 'airline_moderator', airlineCode: 'SD' },
  { email: 'airline.m2@test.com', firstName: 'Airline', lastName: 'Moderator M2', role: 'airline_moderator', airlineCode: 'S2' },
  { email: 'airline.m5@test.com', firstName: 'Airline', lastName: 'Moderator M5', role: 'airline_moderator', airlineCode: 'S4' },
];

async function main() {
  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();
  const db = client.db('travel_platform');
  const users = db.collection('users');
  const airlines = db.collection('airlines');
  const now = new Date();

  const passwordHash = await bcrypt.hash(PASSWORD, 12);

  for (const a of ACCOUNTS) {
    let airlineId = null;
    if (a.airlineCode) {
      const airline = await airlines.findOne({ code: a.airlineCode });
      if (!airline) throw new Error(`Airline ${a.airlineCode} not found. Run seed-flights.js first.`);
      airlineId = airline._id;
    }

    const existing = await users.findOne({ email: a.email });
    if (existing) {
      const set = { role: a.role, status: 'active', updatedAt: now };
      if (airlineId) set.assignedAirlineId = airlineId;
      await users.updateOne({ _id: existing._id }, { $set: set });
      console.log(`${a.email}: exists, updated`);
      continue;
    }

    const doc = {
      email: a.email,
      passwordHash,
      firstName: a.firstName,
      lastName: a.lastName,
      role: a.role,
      status: 'active',
      termsAccepted: true,
      emailVerified: true,
      failedLoginAttempts: 0,
      lockedUntil: null,
      mustChangePassword: false,
      createdAt: now,
      updatedAt: now,
    };
    if (airlineId) doc.assignedAirlineId = airlineId;

    await users.insertOne(doc);
    console.log(`${a.email}: created`);
  }

  await client.close();
  console.log('Staff seed done. Password for all: SecurePass123');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});