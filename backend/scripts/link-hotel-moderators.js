// Links each hotel moderator to their hotel (sets assignedHotelId on the user).
// Run: node --env-file=.env scripts/link-hotel-moderators.js
const mongoose = require('mongoose');

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;
  const users = db.collection('users');
  const hotels = db.collection('hotels');

  const hotelMods = await users.find({ role: 'hotel_moderator' }).toArray();

  for (const mod of hotelMods) {
    const hotel = await hotels.findOne({ moderatorId: mod._id });

    if (hotel) {
      await users.updateOne({ _id: mod._id }, { $set: { assignedHotelId: hotel._id } });
      console.log(`${mod.email} -> ${hotel.name} (${hotel._id})`);
    } else {
      console.log(`No hotel has moderatorId = ${mod.email}. Hotels in the database:`);
      const all = await hotels.find({}, { projection: { name: 1 } }).toArray();
      all.forEach((h) => console.log(`   ${h.name}  ${h._id}`));
    }
  }

  await mongoose.disconnect();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});