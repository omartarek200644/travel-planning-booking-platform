// backend/scripts/reset-hotels.js
// Puts the seeded hotel data back to its seeded state after the evaluation.
// - Deletes hotel bookings and reviews the evaluator created (not part of the seed)
// - Restores seeded booking statuses and refund fields (HB1-HB6)
// - Restores room prices, active flags and availability windows (H1, H2, H4)
// - Recreates a seeded room if it was deleted (R6 has no bookings, so this is safe)
// Does NOT reverse Stripe payments or refunds (Stripe cannot undo them).
// Dry run by default. Add --yes to apply.
// Usage (from the backend folder):
//   node scripts\reset-hotels.js 2026-12-12          (dry run)
//   node scripts\reset-hotels.js 2026-12-12 --yes    (apply)

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { MongoClient } = require('mongodb');
const crypto = require('crypto');

const APPLY = process.argv.includes('--yes');
const DAY_MS = 24 * 60 * 60 * 1000;
const dArg = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : '2026-12-12';
const D = new Date(`${dArg}T00:00:00Z`);
const day = (n) => new Date(D.getTime() + n * DAY_MS);

// Must match seed-hotels.js and seed-luxor.js. R4 and R5 prices are placeholders until confirmed.
const R4_PRICE = 1100;
const R5_PRICE = 1300;

const HOTELS = {
  H1: {
    name: 'GIU Test Hotel',
    rooms: [
      { name: 'R1', capacity: 2, price: 1000, windows: [[5, 8]] },
      { name: 'R2', capacity: 2, price: 1500, windows: [[5, 8]] },
      { name: 'R3', capacity: 2, price: 1200, windows: [[5, 8]] },
      { name: 'R4', capacity: 2, price: R4_PRICE, windows: [[1, 30]] },
      { name: 'R5', capacity: 2, price: R5_PRICE, windows: [[1, 4], [9, 30]] },
      { name: 'R6', capacity: 2, price: 2000, windows: [[1, 30]] },
      { name: 'R7', capacity: 2, price: 2000, windows: [[1, 30]] },
      { name: 'R8', capacity: 2, price: 900, windows: [[1, 30]] },
    ],
  },
  H2: {
    name: 'Seed Hotel H2 Cairo',
    rooms: [
      { name: 'R1', capacity: 2, price: 800, windows: [[5, 8]] },
      { name: 'R2', capacity: 2, price: 800, windows: [[5, 8]] },
    ],
  },
  H4: {
    name: 'Seed Hotel H4 Luxor',
    rooms: [
      { name: 'R1', capacity: 2, price: 1000, windows: [[7, 9]] },
      { name: 'R2', capacity: 2, price: 1000, windows: [[7, 9]] },
    ],
  },
};

// Seeded state of each booking.
const SEEDED_BOOKINGS = {
  HB1: 'confirmed',
  HB2: 'confirmed',
  HB3: 'pending',
  HB4: 'confirmed',
  HB5: 'confirmed',
  HB6: 'cancelled',
};

const RV1_CODES = Array.from({ length: 11 }, (_, i) => `RV1-${i + 1}`);

async function main() {
  console.log(APPLY ? 'APPLYING CHANGES' : 'DRY RUN (add --yes to apply)');

  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();
  const db = client.db('travel_platform');
  const hotels = db.collection('hotels');
  const rooms = db.collection('rooms');
  const availability = db.collection('roomavailabilities');
  const bookings = db.collection('hotelbookings');
  const reviews = db.collection('hotelreviews');
  const now = new Date();

  // Seeded hotels
  const hotelIds = {};
  for (const [key, def] of Object.entries(HOTELS)) {
    const h = await hotels.findOne({ name: def.name });
    if (h) hotelIds[key] = h._id;
    else console.log(`WARNING: ${def.name} not found, skipped`);
  }
  const seededHotelIds = Object.values(hotelIds);

  const seedCodes = [...Object.keys(SEEDED_BOOKINGS), ...RV1_CODES];
  const rv1Ids = (await bookings.find({ seedCode: { $in: RV1_CODES } }, { projection: { _id: 1 } }).toArray()).map((b) => b._id);

  // 1. Reviews that are not on an RV1 stay
  const extraReviews = await reviews.find({ hotelId: { $in: seededHotelIds }, bookingId: { $nin: rv1Ids } }).toArray();
  console.log(`Reviews to delete: ${extraReviews.length}`);
  if (APPLY && extraReviews.length) {
    await reviews.deleteMany({ _id: { $in: extraReviews.map((r) => r._id) } });
  }

  // 2. Bookings that are not part of the seed
  const extraBookings = await bookings.find({ hotelId: { $in: seededHotelIds }, seedCode: { $nin: seedCodes } }).toArray();
  console.log(`Bookings to delete: ${extraBookings.length}`);
  for (const b of extraBookings) console.log(`  ${b.bookingReference} (${b.status})`);
  if (APPLY && extraBookings.length) {
    await bookings.deleteMany({ _id: { $in: extraBookings.map((b) => b._id) } });
  }

  // 3. Seeded bookings back to their seeded status
  for (const [code, status] of Object.entries(SEEDED_BOOKINGS)) {
    const b = await bookings.findOne({ seedCode: code });
    if (!b) {
      console.log(`WARNING: ${code} not found`);
      continue;
    }
    const changes = [];
    if (b.status !== status) changes.push(`status ${b.status} -> ${status}`);
    if (b.refundStatus && b.refundStatus !== 'NONE') changes.push(`refundStatus ${b.refundStatus} -> NONE`);
    if (changes.length) console.log(`${code}: ${changes.join(', ')}`);
    if (APPLY && changes.length) {
      await bookings.updateOne(
        { _id: b._id },
        {
          $set: { status, refundStatus: 'NONE', refundAmount: 0, updatedAt: now },
          $unset: { refundId: '' },
        },
      );
    }
  }

  // 4. Rooms, prices, active flags and availability windows
  for (const [key, def] of Object.entries(HOTELS)) {
    const hotelId = hotelIds[key];
    if (!hotelId) continue;

    if (APPLY) {
      await hotels.updateOne({ _id: hotelId }, { $set: { isActive: true, updatedAt: now } });
    }

    for (const r of def.rooms) {
      let room = await rooms.findOne({ hotelId, name: r.name });
      if (!room) console.log(`${key} ${r.name}: missing, will recreate`);

      if (APPLY) {
        if (!room) {
          const res = await rooms.insertOne({
            hotelId,
            name: r.name,
            capacity: r.capacity,
            pricePerNight: r.price,
            totalUnits: 1,
            isActive: true,
            createdAt: now,
            updatedAt: now,
          });
          room = await rooms.findOne({ _id: res.insertedId });
        } else {
          await rooms.updateOne(
            { _id: room._id },
            { $set: { capacity: r.capacity, pricePerNight: r.price, totalUnits: 1, isActive: true, updatedAt: now } },
          );
        }

        await availability.deleteMany({ roomId: room._id });
        for (const [from, to] of r.windows) {
          await availability.insertOne({
            hotelId,
            roomId: room._id,
            startDate: day(from),
            endDate: day(to),
            createdAt: now,
            updatedAt: now,
          });
        }
      }
    }
    console.log(`${key}: rooms and windows ${APPLY ? 'reset' : 'would be reset'}`);
  }

  await client.close();
  console.log(APPLY ? 'Hotel reset done.' : 'Dry run done. Run again with --yes to apply.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});