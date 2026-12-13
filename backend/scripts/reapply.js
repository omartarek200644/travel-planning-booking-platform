// backend/scripts/reapply.js
// Re-creates the time-sensitive data right before the evaluation slot:
// S1:       U2's session is backdated 31 minutes, so it is expired.
// U4:       5 wrong-password logins lock the account for 15 minutes.
// HOLD-F5:  a 10-minute pending hold on F5 (SD105), held by U5.
// Run right before the slot: node scripts\reapply.js
require('dotenv').config();
const mongoose = require('mongoose');

const API = 'http://localhost:3000/api';
const PASSWORD = 'SecurePass123';

function passenger(n) {
  return {
    fullName: `Test Passenger ${n}`,
    dateOfBirth: '1990-01-01',
    passportNumber: `P${String(n).padStart(8, '0')}`,
    extraBags: 0,
    extraBagWeightKg: 0,
  };
}

async function login(email, password) {
  return fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
}

async function cookieFor(email) {
  const res = await login(email, PASSWORD);
  if (!res.ok) throw new Error(`Login failed for ${email}: ${res.status} ${await res.text()}`);
  return res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
}

async function call(method, path, cookie, body) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} failed: ${res.status} ${text}`);
  return text ? JSON.parse(text) : null;
}

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;

  // S1: U2's last activity was 31 minutes ago, so the next authenticated request is expired.
  await db.collection('users').updateOne(
    { email: 'traveler2@test.com' },
    { $set: { lastActivityAt: new Date(Date.now() - 31 * 60_000) } },
  );
  console.log('S1      U2 session backdated 31 minutes');

  // U4: five wrong passwords lock the account for 15 minutes.
  for (let i = 1; i <= 5; i++) {
    const res = await login('traveler4@test.com', 'Wrong-Password-1');
    console.log(`U4      failed login ${i}/5: HTTP ${res.status}`);
  }
  const locked = await login('traveler4@test.com', PASSWORD);
  console.log(`U4      correct password now: HTTP ${locked.status} ${await locked.text()}`);

  // HOLD-F5: a 10-minute pending hold on F5, created last so it is as fresh as possible.
  const cookie = await cookieFor('traveler5@test.com');
  const flight = await db.collection('flights').findOne({ flightNumber: 'SD105' });
  if (!flight) throw new Error('Flight SD105 (F5) not found. Run seed-flights first.');
  const hold = await call('POST', '/flight-bookings/hold', cookie, {
    flightId: String(flight._id),
    cabinClass: 'Economy',
    seats: 1,
    passengers: [passenger(1)],
  });
  console.log(`HOLD-F5 pending hold ${hold._id} on SD105, expires ${hold.expiresAt}`);

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err.message);
  await mongoose.disconnect();
  process.exit(1);
});