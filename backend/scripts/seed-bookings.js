// backend/scripts/seed-bookings.js
// Creates confirmed flight bookings through the real hold -> pay -> Stripe flow.
// Run from the backend folder with: node scripts\seed-bookings.js
// Needs the backend running (port 3000), and stripe listen running.
require('dotenv').config();
const mongoose = require('mongoose');
const Stripe = require('stripe');

const API = 'http://localhost:3000/api';
const PASSWORD = 'SecurePass123';
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// From backend/src/bookings/config/policies.ts (flight policies, version '1.0').
const FLIGHT_POLICIES = [
  { id: 'cancellation', version: '1.0' },
  { id: 'baggage', version: '1.0' },
];

// FB rows from the Seed List. Cabin and seats are ASSUMED (Economy, 1 seat) where the sheet doesn't say.
const BOOKINGS = [
  { id: 'FB1', email: 'traveler@test.com', flightNumber: 'SD104', cabinClass: 'Economy', seats: 1 },  // U1, F4, never cancel
  { id: 'FB3', email: 'traveler2@test.com', flightNumber: 'SD104', cabinClass: 'Economy', seats: 1 }, // U2, F4, total 1,000
  { id: 'FB4', email: 'traveler6@test.com', flightNumber: 'S4301', cabinClass: 'Economy', seats: 1 }, // U6, F9 (AL4)
  { id: 'FB5', email: 'traveler2@test.com', flightNumber: 'SD105', cabinClass: 'Economy', seats: 1 }, // U2, F5
  { id: 'FB6', email: 'traveler@test.com', flightNumber: 'SD106', cabinClass: 'Economy', seats: 1 },  // U1, F6 (departed)
];

function passenger(n) {
  return {
    fullName: `Test Passenger ${n}`,
    dateOfBirth: '1990-01-01',
    passportNumber: `P${String(n).padStart(8, '0')}`,
    extraBags: 0,
    extraBagWeightKg: 0,
  };
}

async function login(email) {
  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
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

async function seedBooking(db, b) {
  const cookie = await login(b.email);
  const user = await db.collection('users').findOne({ email: b.email });
  const flight = await db.collection('flights').findOne({ flightNumber: b.flightNumber });
  if (!user) throw new Error(`${b.id}: user ${b.email} not found`);
  if (!flight) throw new Error(`${b.id}: flight ${b.flightNumber} not found`);

  // Step 1: hold the seats (creates a PENDING_PAYMENT booking, 10-minute hold).
  const passengers = Array.from({ length: b.seats }, (_, i) => passenger(i + 1));
  const hold = await call('POST', '/flight-bookings/hold', cookie, {
    flightId: String(flight._id),
    cabinClass: b.cabinClass,
    seats: b.seats,
    passengers,
  });
  const bookingId = new mongoose.Types.ObjectId(String(hold._id));

  // Step 2: accept the flight policies, which the app requires before payment (PAY-02).
  await db.collection('policyacceptances').insertMany(
    FLIGHT_POLICIES.map((p) => ({
      userId: user._id,
      bookingType: 'flight',
      bookingId,
      policyId: p.id,
      policyVersion: p.version,
      acceptedAt: new Date(),
    })),
  );

  // Step 3: ask the app for a PaymentIntent for this booking.
  const pay = await call('POST', `/flight-bookings/${bookingId}/pay`, cookie);

  // Step 4: confirm the intent with Stripe's test card. Stripe then sends the webhook.
  await stripe.paymentIntents.confirm(pay.paymentIntentId, {
    payment_method: 'pm_card_visa',
    return_url: 'http://localhost:3001/bookings',
  });

  // Step 5: wait for the webhook to set the booking to CONFIRMED.
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const details = await call('GET', `/flight-bookings/${bookingId}/details`, cookie);
    if (details.status === 'CONFIRMED') {
      console.log(`${b.id} CONFIRMED  reference=${details.reference}  paymentIntent=${pay.paymentIntentId}`);
      return;
    }
  }
  throw new Error(`${b.id}: not CONFIRMED after 60s. Check that stripe listen is running.`);
}

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;
  for (const b of BOOKINGS) {
    await seedBooking(db, b);
  }
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err.message);
  await mongoose.disconnect();
  process.exit(1);
});