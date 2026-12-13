// backend/scripts/seed-luxor.js
// Seeds H4 (Luxor hotel): two rooms free D+7 to D+9. No bookings.
// The sheet gives no price or room count, so prices below are PLACEHOLDERS. Check them.
// Usage (from the backend folder):  node scripts\seed-luxor.js 2026-12-12
// Safe to re-run: existing hotel, rooms and windows are skipped.

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { MongoClient } = require('mongodb');

const DAY_MS = 24 * 60 * 60 * 1000;
const dArg = process.argv[2] || '2026-12-12';
const D = new Date(`${dArg}T00:00:00Z`);
const day = (n) => new Date(D.getTime() + n * DAY_MS);

// PLACEHOLDER prices: the sheet row for H4 does not give them.
const H4_ROOMS = [
  { name: 'R1', capacity: 2, price: 1000 },
  { name: 'R2', capacity: 2, price: 1000 },
];

async function main() {
  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();
  const db = client.db('travel_platform');
  const users = db.collection('users');
  const hotels = db.collection('hotels');
  const rooms = db.collection('rooms');
  const availability = db.collection('roomavailabilities');
  const now = new Date();

  // The sheet says the moderator is optional, but the schema requires one.
  // Reuse hotel.mod2@test.com (owner of H2).
  const mod = await users.findOne({ email: 'hotel.mod2@test.com' });
  if (!mod) throw new Error('hotel.mod2@test.com not found. Run seed-hotels.js first.');

  let h4 = await hotels.findOne({ name: 'Seed Hotel H4 Luxor' });
  if (!h4) {
    const r = await hotels.insertOne({
      name: 'Seed Hotel H4 Luxor',
      city: 'Luxor',
      country: 'Egypt',
      description: 'Luxor test hotel (H4)',
      cancellationPolicy: 'Standard policy',
      checkInTime: '14:00',
      checkOutTime: '12:00',
      isActive: true,
      moderatorId: mod._id,
      createdAt: now,
      updatedAt: now,
    });
    h4 = await hotels.findOne({ _id: r.insertedId });
    console.log('Hotel created: Seed Hotel H4 Luxor');
  } else {
    console.log('Hotel exists: Seed Hotel H4 Luxor');
  }

  for (const d of H4_ROOMS) {
    let room = await rooms.findOne({ hotelId: h4._id, name: d.name });
    if (!room) {
      const r = await rooms.insertOne({
        hotelId: h4._id,
        name: d.name,
        capacity: d.capacity,
        pricePerNight: d.price,
        totalUnits: 1,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
      room = await rooms.findOne({ _id: r.insertedId });
      console.log(`Room created: H4 ${d.name}`);
    }

    const exists = await availability.findOne({ roomId: room._id, startDate: day(7) });
    if (!exists) {
      await availability.insertOne({
        hotelId: h4._id,
        roomId: room._id,
        startDate: day(7),
        endDate: day(9),
        createdAt: now,
        updatedAt: now,
      });
      console.log(`Window added: H4 ${d.name} D+7 to D+9`);
    } else {
      console.log(`Window exists: H4 ${d.name}`);
    }
  }

  await client.close();
  console.log('Luxor seed done.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});