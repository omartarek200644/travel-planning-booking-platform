// backend/scripts/seed-hotel-details.js
// Fills in profile details for the seeded hotels: address, star class, amenities,
// photo links, cancellation tiers, and room numbers, types and beds for their rooms.
// Photos are placeholder images from placehold.co, so replace them with real photos later.
// Rooms that are not in the seed list (for example "Available room") get the next free number in their hotel.
// Safe to re-run: it sets the same values again.
// Usage (from the backend folder):  node scripts\seed-hotel-details.js

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { MongoClient } = require('mongodb');

const TIERS = [
  { daysBeforeCheckIn: 7, refundPercentage: 100 },
  { daysBeforeCheckIn: 3, refundPercentage: 50 },
  { daysBeforeCheckIn: 1, refundPercentage: 20 },
];

const placeholder = (text) =>
  `https://placehold.co/800x500?text=${encodeURIComponent(text)}`;

// Room numbers, types and beds for the seeded rooms, keyed by room name.
const HOTELS = [
  {
    name: 'GIU Test Hotel',
    address: 'Smart Village, Km 28 Cairo-Alexandria Desert Road, Giza',
    starClass: 4,
    amenities: ['Wi-Fi', 'Pool', 'Parking', 'Restaurant', 'Gym'],
    photos: [placeholder('GIU Test Hotel Lobby'), placeholder('GIU Test Hotel Room')],
    rooms: {
      R1: { roomNumber: '101', roomType: 'Double', beds: 1 },
      R2: { roomNumber: '102', roomType: 'Twin', beds: 2 },
      R3: { roomNumber: '103', roomType: 'Double', beds: 1 },
      R4: { roomNumber: '104', roomType: 'Suite', beds: 1 },
      R5: { roomNumber: '105', roomType: 'Family', beds: 2 },
      R6: { roomNumber: '106', roomType: 'Suite', beds: 1 },
      R7: { roomNumber: '107', roomType: 'Double', beds: 1 },
      R8: { roomNumber: '108', roomType: 'Single', beds: 1 },
    },
  },
  {
    name: 'Seed Hotel H2 Cairo',
    address: 'Downtown Cairo, near Tahrir Square',
    starClass: 3,
    amenities: ['Wi-Fi', 'Breakfast', 'Air conditioning'],
    photos: [placeholder('Seed Hotel H2 Cairo')],
    rooms: {
      R1: { roomNumber: '201', roomType: 'Double', beds: 1 },
      R2: { roomNumber: '202', roomType: 'Twin', beds: 2 },
    },
  },
  {
    name: 'Seed Hotel H4 Luxor',
    address: 'Corniche El Nile, Luxor',
    starClass: 5,
    amenities: ['Pool', 'Wi-Fi', 'Spa', 'Nile view'],
    photos: [placeholder('Seed Hotel H4 Luxor')],
    rooms: {
      R1: { roomNumber: '401', roomType: 'Double', beds: 1 },
      R2: { roomNumber: '402', roomType: 'Twin', beds: 2 },
    },
  },
];

async function main() {
  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();
  const db = client.db('travel_platform');
  const hotels = db.collection('hotels');
  const rooms = db.collection('rooms');
  const now = new Date();

  for (const def of HOTELS) {
    const hotel = await hotels.findOne({ name: def.name });

    if (!hotel) {
      console.log(`Hotel not found, skipped: ${def.name}`);
      continue;
    }

    await hotels.updateOne(
      { _id: hotel._id },
      {
        $set: {
          address: def.address,
          starClass: def.starClass,
          amenities: def.amenities,
          photos: def.photos,
          cancellationTiers: TIERS,
          updatedAt: now,
        },
      },
    );
    console.log(`Hotel updated: ${def.name}`);

    const hotelRooms = await rooms.find({ hotelId: hotel._id }).sort({ name: 1 }).toArray();

    // Numbers already used in this hotel, including the ones this script is about to set.
    const used = new Set(hotelRooms.map((room) => room.roomNumber).filter(Boolean));
    for (const mapped of Object.values(def.rooms)) used.add(mapped.roomNumber);

    // Seeded rooms get their fixed numbers.
    for (const room of hotelRooms) {
      const mapped = def.rooms[room.name];
      if (!mapped) continue;

      const clash = hotelRooms.find(
        (other) =>
          other._id.toString() !== room._id.toString() &&
          other.roomNumber === mapped.roomNumber,
      );

      if (clash) {
        console.log(`  Skipped ${room.name}: number ${mapped.roomNumber} is used by "${clash.name}"`);
        continue;
      }

      await rooms.updateOne(
        { _id: room._id },
        {
          $set: {
            roomNumber: mapped.roomNumber,
            roomType: mapped.roomType,
            beds: mapped.beds,
            updatedAt: now,
          },
        },
      );
      console.log(`  Room ${mapped.roomNumber} = ${room.name} (${mapped.roomType}, ${mapped.beds} bed(s))`);
    }

    // Any other room without a number gets the next free one in this hotel.
    let next = 501;

    for (const room of hotelRooms) {
      if (def.rooms[room.name] || room.roomNumber) continue;

      while (used.has(String(next))) next++;

      const number = String(next);
      used.add(number);
      next++;

      await rooms.updateOne({ _id: room._id }, { $set: { roomNumber: number, updatedAt: now } });
      console.log(`  Room ${number} = ${room.name} (not in seed list, numbered automatically)`);
    }
  }

  await client.close();
  console.log('Hotel details seed done.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});