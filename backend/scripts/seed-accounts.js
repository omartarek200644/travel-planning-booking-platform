// backend/scripts/seed-accounts.js
// Creates test traveler accounts directly in the users collection.
// Skips any email that already exists. Run from the backend folder: node scripts\seed-accounts.js
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const PASSWORD = 'SecurePass123';

const ACCOUNTS = [
  { email: 'traveler@test.com', firstName: 'Traveler', lastName: 'Main', status: 'active' },     // U1
  // U2's email is not in the Seed List. This is a placeholder; change it if your team uses another.
  { email: 'traveler2@test.com', firstName: 'Traveler', lastName: 'Second', status: 'active' }, // U2
  { email: 'traveler3@test.com', firstName: 'Traveler', lastName: 'Suspended', status: 'suspended' }, // U3
  // U4 is created active here. Its 5 failed logins and 15-minute lock are applied by the re-apply script.
  { email: 'traveler4@test.com', firstName: 'Traveler', lastName: 'Locked', status: 'active' },   // U4
  { email: 'traveler5@test.com', firstName: 'Traveler', lastName: 'Deactivatable', status: 'active' }, // U5
  { email: 'traveler6@test.com', firstName: 'Traveler', lastName: 'Six', status: 'active' },     // U6
];

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  const users = mongoose.connection.db.collection('users');

  // Hash here because insertOne skips the app's save hook.
  const passwordHash = await bcrypt.hash(PASSWORD, 12);
  const now = new Date();

  for (const a of ACCOUNTS) {
    const exists = await users.findOne({ email: a.email });
    if (exists) {
      console.log(`skip   ${a.email} (already exists)`);
      continue;
    }
    await users.insertOne({
      email: a.email,
      passwordHash,
      firstName: a.firstName,
      lastName: a.lastName,
      role: 'user',
      status: a.status,
      assignedAirlineId: null,
      assignedHotelId: null,
      lastLoginAt: null,
      failedLoginAttempts: 0,
      lockedUntil: null,
      emailVerified: true,
      emailVerificationToken: null,
      emailVerificationExpires: null,
      passwordResetToken: null,
      passwordResetExpires: null,
      preferences: [],
      avatarUrl: null,
      termsAccepted: true,
      phoneNumber: null,
      mustChangePassword: false,
      refreshTokenHash: null,
      lastActivityAt: null,
      createdAt: now,
      updatedAt: now,
    });
    console.log(`added  ${a.email} (${a.status})`);
  }

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err.message);
  await mongoose.disconnect();
  process.exit(1);
});