// backend/scripts/seed-reviews.js
// Seeds RV1: 11 reviews on H1 (GIU Test Hotel). Each review sits on its own
// completed stay (confirmed, past check-out), paid with a real Stripe test PaymentIntent.
// Usage (from the backend folder):  node scripts\seed-reviews.js 2026-12-12
// Safe to re-run: stays already seeded are skipped.

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { MongoClient } = require('mongodb');
const Stripe = require('stripe');
const crypto = require('crypto');

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

const DAY_MS = 24 * 60 * 60 * 1000;
const dArg = process.argv[2] || '2026-12-12';
const D = new Date(`${dArg}T00:00:00Z`);
const day = (n) => new Date(D.getTime() + n * DAY_MS);

// Reviewers: U1, U2, U5, U6 (U3 is suspended and U4 is locked, so they don't review).
const REVIEWERS = ['traveler@test.com', 'traveler2@test.com', 'traveler5@test.com', 'traveler6@test.com'];
const ROOM_NAMES = ['R1', 'R2', 'R3', 'R6', 'R8'];

const REVIEWS = [
  { rating: 5, comment: 'Spotless room and very friendly staff. Would book again.' },
  { rating: 4, comment: 'Great location and comfortable beds. Breakfast could be better.' },
  { rating: 5, comment: 'Check-in was quick and the room was exactly as pictured.' },
  { rating: 3, comment: 'Decent stay overall, but the air conditioning was slow to cool the room.' },
  { rating: 4, comment: 'Good value for Cairo. Quiet at night.' },
  { rating: 5, comment: 'The staff went out of their way to help with our luggage.' },
  { rating: 2, comment: 'Room was smaller than expected and the Wi-Fi kept dropping.' },
  { rating: 4, comment: 'Clean, modern, and close to the metro.' },
  { rating: 5, comment: 'Excellent service from start to finish.' },
  { rating: 3, comment: 'Average experience. Nothing wrong, nothing special.' },
  { rating: 4, comment: 'Nice hotel with a helpful front desk. Will consider returning.' },
];

async function main() {
  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();
  const db = client.db('travel_platform');
  const users = db.collection('users');
  const hotels = db.collection('hotels');
  const rooms = db.collection('rooms');
  const bookings = db.collection('hotelbookings');
  const reviews = db.collection('hotelreviews');
  const now = new Date();

  const h1 = await hotels.findOne({ name: 'GIU Test Hotel' });
  if (!h1) throw new Error('GIU Test Hotel not found. Run seed-hotels.js first.');

  for (let i = 0; i < REVIEWS.length; i++) {
    const seedCode = `RV1-${i + 1}`;
    const review = REVIEWS[i];

    const user = await users.findOne({ email: REVIEWERS[i % REVIEWERS.length] });
    if (!user) throw new Error(`${REVIEWERS[i % REVIEWERS.length]} not found. Run seed-accounts.js first.`);

    const room = await rooms.findOne({ hotelId: h1._id, name: ROOM_NAMES[i % ROOM_NAMES.length] });
    if (!room) throw new Error(`Room ${ROOM_NAMES[i % ROOM_NAMES.length]} not found. Run seed-hotels.js first.`);

    // One night per stay, all in the past (check-out between D-9 and D-29).
    const fromDay = -(10 + i * 2);
    const toDay = fromDay + 1;

    let booking = await bookings.findOne({ seedCode });
    if (!booking) {
      const pi = await stripe.paymentIntents.create({
        amount: room.pricePerNight * 100,
        currency: 'egp',
        payment_method: 'pm_card_visa',
        confirm: true,
        automatic_payment_methods: { enabled: true, allow_redirects: 'never' },
        description: `Seed ${seedCode} (H1 ${room.name})`,
      });
      if (pi.status !== 'succeeded') {
        throw new Error(`${seedCode}: PaymentIntent ${pi.id} status is ${pi.status}`);
      }

      const r = await bookings.insertOne({
        seedCode,
        userId: user._id,
        hotelId: h1._id,
        rooms: [{ roomId: room._id, quantity: 1, pricePerNight: room.pricePerNight }],
        checkInDate: day(fromDay),
        checkOutDate: day(toDay),
        guests: 2,
        totalPrice: room.pricePerNight,
        currency: 'EGP',
        status: 'confirmed',
        bookingReference: 'HTL-' + crypto.randomBytes(3).toString('hex').toUpperCase(),
        paymentIntentId: pi.id,
        paymentStatus: 'paid',
        paidAt: now,
        refundStatus: 'NONE',
        refundAmount: 0,
        createdAt: day(fromDay),
        updatedAt: day(fromDay),
      });
      booking = await bookings.findOne({ _id: r.insertedId });
      console.log(`${seedCode} stay created: ${booking.bookingReference} ${room.pricePerNight} EGP ${pi.id}`);
    } else {
      console.log(`${seedCode} stay exists, skipped`);
    }

    if (await reviews.findOne({ bookingId: booking._id })) {
      console.log(`${seedCode} review exists, skipped`);
      continue;
    }

    await reviews.insertOne({
      hotelId: h1._id,
      userId: user._id,
      bookingId: booking._id,
      rating: review.rating,
      comment: review.comment,
      createdAt: now,
      updatedAt: now,
    });
    console.log(`${seedCode} review added by ${user.email} (${review.rating}/5)`);
  }

  await client.close();
  console.log('Review seed done.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});