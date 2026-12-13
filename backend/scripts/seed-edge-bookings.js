// backend/scripts/seed-edge-bookings.js
// FB2: U1 books F5 (SD105), then cancels it through the app so the refund is real.
// FB7: U2 starts a hold on F7 (SD107) with a PaymentIntent, then the hold is expired so the app cancels the intent.
// Run from the backend folder: node scripts\seed-edge-bookings.js
// Needs the backend running (port 3000), stripe listen running, and seed-bookings already run.
require('dotenv').config();
const mongoose = require('mongoose');
const Stripe = require('stripe');

const API = 'http://localhost:3000/api';
const PASSWORD = 'SecurePass123';
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// Same flight policies as seed-bookings.js (backend/src/bookings/config/policies.ts).
const FLIGHT_POLICIES = [
  { id: 'cancellation', version: '1.0' },
  { id: 'baggage', version: '1.0' },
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

// Hold the seat, accept the policies and create the PaymentIntent (no card confirmation yet).
async function holdAndStartPayment(db, b) {
  const cookie = await login(b.email);
  const user = await db.collection('users').findOne({ email: b.email });
  const flight = await db.collection('flights').findOne({ flightNumber: b.flightNumber });
  if (!user) throw new Error(`${b.id}: user ${b.email} not found`);
  if (!flight) throw new Error(`${b.id}: flight ${b.flightNumber} not found`);

  const hold = await call('POST', '/flight-bookings/hold', cookie, {
    flightId: String(flight._id),
    cabinClass: b.cabinClass,
    seats: b.seats,
    passengers: [passenger(1)],
  });
  const bookingId = new mongoose.Types.ObjectId(String(hold._id));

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

  const pay = await call('POST', `/flight-bookings/${bookingId}/pay`, cookie);
  return { cookie, bookingId, pay };
}

// Poll the booking until it reaches the wanted status (the Stripe webhook moves it to CONFIRMED).
async function waitForStatus(cookie, bookingId, wanted) {
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const details = await call('GET', `/flight-bookings/${bookingId}/details`, cookie);
    if (details.status === wanted) return details;
  }
  throw new Error(`Booking ${bookingId} did not reach ${wanted} within 60s. Check that stripe listen is running.`);
}

// FB2: confirmed booking, then cancelled through the app (refund goes through Stripe).
async function seedFB2(db) {
  const { cookie, bookingId, pay } = await holdAndStartPayment(db, {
    id: 'FB2', email: 'traveler@test.com', flightNumber: 'SD105', cabinClass: 'Economy', seats: 1,
  });
  await stripe.paymentIntents.confirm(pay.paymentIntentId, {
    payment_method: 'pm_card_visa',
    return_url: 'http://localhost:3001/bookings',
  });
  const confirmed = await waitForStatus(cookie, bookingId, 'CONFIRMED');
  console.log(`FB2 booked         reference=${confirmed.reference}`);

  const preview = await call('GET', `/flight-bookings/${bookingId}/cancel-preview`, cookie);
  const result = await call('POST', `/flight-bookings/${bookingId}/cancel`, cookie, { confirmRefund: true });
  console.log(`FB2 CANCELLED      refund=${result.refundAmount} (${result.refundPercent ?? preview.refundPercent}%)  refundStatus=${result.refundStatus}`);
}

// FB7: a hold with a PaymentIntent, pushed into the past so the expiry job releases it.
async function seedFB7(db) {
  const { bookingId, pay } = await holdAndStartPayment(db, {
    id: 'FB7', email: 'traveler2@test.com', flightNumber: 'SD107', cabinClass: 'Economy', seats: 1,
  });
  await db.collection('flightbookings').updateOne(
    { _id: bookingId },
    { $set: { expiresAt: new Date(Date.now() - 60_000) } },
  );
  console.log(`FB7 hold expired   paymentIntent=${pay.paymentIntentId} (expiry job cancels it within about a minute)`);
}

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;
  await seedFB2(db);
  await seedFB7(db);
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err.message);
  await mongoose.disconnect();
  process.exit(1);
});