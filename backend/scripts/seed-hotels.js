// backend/scripts/seed-hotels.js
// Seeds hotels H1 and H2, their rooms, availability windows and bookings HB1-HB6.
// Confirmed bookings are paid with real Stripe test PaymentIntents (pm_card_visa).
// Usage (from the backend folder):  node scripts\seed-hotels.js 2026-12-12
// Safe to re-run: existing hotels, rooms, windows and bookings are skipped.

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { MongoClient } = require('mongodb');
const bcrypt = require('bcrypt');
const Stripe = require('stripe');
const crypto = require('crypto');

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// CHECK THESE against the Seed List sheet. R4 price is not in the sheet rows I have.
const R4_PRICE = 1100;
const R5_PRICE = 1300;

const DAY_MS = 24 * 60 * 60 * 1000;
const dArg = process.argv[2] || '2026-12-12';
const D = new Date(`${dArg}T00:00:00Z`);
const day = (n) => new Date(D.getTime() + n * DAY_MS);

// Room windows are [fromDay, toDay] relative to D.
// R1-R3 are free D+5 to D+8 (per the sheet rows). R5 is blocked D+5 to D+8.
const H1_ROOMS = [
  { name: 'R1', capacity: 2, price: 1000, windows: [[5, 8]] },
  { name: 'R2', capacity: 2, price: 1500, windows: [[5, 8]] },
  { name: 'R3', capacity: 2, price: 1200, windows: [[5, 8]] },
  { name: 'R4', capacity: 2, price: R4_PRICE, windows: [[1, 30]] },
  { name: 'R5', capacity: 2, price: R5_PRICE, windows: [[1, 4], [9, 30]] },
  { name: 'R6', capacity: 2, price: 2000, windows: [[1, 30]] },
  { name: 'R7', capacity: 2, price: 2000, windows: [[1, 30]] },
  { name: 'R8', capacity: 2, price: 900, windows: [[1, 30]] },
];

const H2_ROOMS = [
  { name: 'R1', capacity: 2, price: 800, windows: [[5, 8]] },
  { name: 'R2', capacity: 2, price: 800, windows: [[5, 8]] },
];

// from/to are day offsets from D. status defaults to confirmed.
// pay=true creates a real Stripe test payment.
// R6 must stay unreserved (sheet), so HB3 uses R7 (same 2000 price).
const BOOKINGS = [
  { code: 'HB1', email: 'traveler@test.com', hotel: 'H1', room: 'R7', from: -6, to: -3, status: 'confirmed', pay: true },
  { code: 'HB2', email: 'traveler@test.com', hotel: 'H1', room: 'R1', from: 20, to: 22, status: 'confirmed', pay: true },
  { code: 'HB3', email: 'traveler2@test.com', hotel: 'H1', room: 'R7', from: 5, to: 6, status: 'pending', pay: false, ageMinutes: 60 },
  { code: 'HB4', email: 'traveler2@test.com', hotel: 'H1', room: 'R8', from: 5, to: 6, status: 'confirmed', pay: true },
  { code: 'HB5', email: 'traveler2@test.com', hotel: 'H1', room: 'R4', from: 6, to: 7, status: 'confirmed', pay: true },
  { code: 'HB6', email: 'traveler@test.com', hotel: 'H1', room: 'R2', from: 10, to: 12, status: 'cancelled', pay: false },
];

async function main() {
  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();
  const db = client.db('travel_platform');
  const users = db.collection('users');
  const hotels = db.collection('hotels');
  const rooms = db.collection('rooms');
  const availability = db.collection('roomavailabilities');
  const bookings = db.collection('hotelbookings');
  const now = new Date();

  // 1. Hotel moderators
  const modH1 = await users.findOne({ email: 'hotel.mod@test.com' });
  if (!modH1) throw new Error('hotel.mod@test.com not found');
  await users.updateOne({ _id: modH1._id }, { $set: { role: 'hotel_moderator', status: 'active' } });

  let modH2 = await users.findOne({ email: 'hotel.mod2@test.com' });
  if (!modH2) {
    const r = await users.insertOne({
      email: 'hotel.mod2@test.com',
      passwordHash: await bcrypt.hash('SecurePass123', 12),
      firstName: 'Hotel',
      lastName: 'Moderator Two',
      role: 'hotel_moderator',
      status: 'active',
      termsAccepted: true,
      emailVerified: true,
      failedLoginAttempts: 0,
      lockedUntil: null,
      mustChangePassword: false,
      createdAt: now,
      updatedAt: now,
    });
    modH2 = { _id: r.insertedId };
    console.log('Created hotel.mod2@test.com');
  }

  // 2. Hotels
  async function ensureHotel(doc, moderatorId) {
    let h = await hotels.findOne({ name: doc.name });
    if (!h) {
      const r = await hotels.insertOne({
        ...doc,
        country: 'Egypt',
        checkInTime: '14:00',
        checkOutTime: '12:00',
        isActive: true,
        moderatorId,
        createdAt: now,
        updatedAt: now,
      });
      h = await hotels.findOne({ _id: r.insertedId });
      console.log(`Hotel created: ${doc.name}`);
    } else {
      console.log(`Hotel exists: ${doc.name}`);
    }
    return h;
  }

  const h1 = await ensureHotel(
    {
      name: 'GIU Test Hotel',
      city: 'Cairo',
      description: 'Main test hotel (H1)',
      cancellationPolicy: '7 days before check-in: 100%. 3 days: 50%. 1 day: 20%.',
    },
    modH1._id,
  );
  const h2 = await ensureHotel(
    {
      name: 'Seed Hotel H2 Cairo',
      city: 'Cairo',
      description: 'Unrated test hotel (H2), no reviews',
      cancellationPolicy: 'Standard policy',
    },
    modH2._id,
  );

  await users.updateOne({ _id: modH1._id }, { $set: { assignedHotelId: h1._id } });
  await users.updateOne({ _id: modH2._id }, { $set: { assignedHotelId: h2._id } });

  // 3. Rooms and availability windows
  async function ensureRooms(hotel, defs) {
    const map = {};
    for (const d of defs) {
      let room = await rooms.findOne({ hotelId: hotel._id, name: d.name });
      if (!room) {
        const r = await rooms.insertOne({
          hotelId: hotel._id,
          name: d.name,
          capacity: d.capacity,
          pricePerNight: d.price,
          totalUnits: 1,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        });
        room = await rooms.findOne({ _id: r.insertedId });
        console.log(`Room created: ${hotel.name} ${d.name}`);
      }
      map[d.name] = room;
      for (const [from, to] of d.windows) {
        const exists = await availability.findOne({ roomId: room._id, startDate: day(from) });
        if (!exists) {
          await availability.insertOne({
            hotelId: hotel._id,
            roomId: room._id,
            startDate: day(from),
            endDate: day(to),
            createdAt: now,
            updatedAt: now,
          });
        }
      }
    }
    return map;
  }

  const h1Rooms = await ensureRooms(h1, H1_ROOMS);
  const h2Rooms = await ensureRooms(h2, H2_ROOMS);
  const roomsByHotel = { H1: h1Rooms, H2: h2Rooms };
  const hotelByKey = { H1: h1, H2: h2 };

  // 4. Bookings (confirmed ones are paid through Stripe test mode)
  for (const b of BOOKINGS) {
    if (await bookings.findOne({ seedCode: b.code })) {
      console.log(`${b.code} exists, skipped`);
      continue;
    }
    const user = await users.findOne({ email: b.email });
    if (!user) throw new Error(`${b.email} not found. Run seed-accounts.js first.`);

    const hotel = hotelByKey[b.hotel];
    const room = roomsByHotel[b.hotel][b.room];
    const nights = b.to - b.from;
    const totalPrice = nights * room.pricePerNight;
    const created = b.ageMinutes ? new Date(now.getTime() - b.ageMinutes * 60 * 1000) : now;

    const doc = {
      seedCode: b.code,
      userId: user._id,
      hotelId: hotel._id,
      rooms: [{ roomId: room._id, quantity: 1, pricePerNight: room.pricePerNight }],
      checkInDate: day(b.from),
      checkOutDate: day(b.to),
      guests: 2,
      totalPrice,
      currency: 'EGP',
      status: b.status,
      bookingReference: 'HTL-' + crypto.randomBytes(3).toString('hex').toUpperCase(),
      paymentStatus: 'unpaid',
      refundStatus: 'NONE',
      refundAmount: 0,
      createdAt: created,
      updatedAt: created,
    };

    if (b.pay) {
      const pi = await stripe.paymentIntents.create({
        amount: totalPrice * 100,
        currency: 'egp',
        payment_method: 'pm_card_visa',
        confirm: true,
        automatic_payment_methods: { enabled: true, allow_redirects: 'never' },
        description: `Seed ${b.code} (${b.hotel} ${b.room})`,
      });
      if (pi.status !== 'succeeded') {
        throw new Error(`${b.code}: PaymentIntent ${pi.id} status is ${pi.status}`);
      }
      doc.paymentIntentId = pi.id;
      doc.paymentStatus = 'paid';
      doc.paidAt = now;
    }

    await bookings.insertOne(doc);
    console.log(`${b.code} created: ${doc.bookingReference} ${totalPrice} EGP ${b.status}${b.pay ? ' ' + doc.paymentIntentId : ''}`);
  }

  await client.close();
  console.log('Hotel seed done.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});