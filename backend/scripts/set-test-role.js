const mongoose = require('mongoose');

const ROLES = ['user', 'admin', 'airline_moderator', 'hotel_moderator'];

async function main() {
  const [email, role, target] = process.argv.slice(2);
  if (!email || !ROLES.includes(role)) {
    console.log(`Usage: node scripts/set-test-role.js <email> <${ROLES.join('|')}> [airline code | hotel name]`);
    return;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set');
  await mongoose.connect(uri);
  const db = mongoose.connection.db;

  const update = { role };

  if (role === 'airline_moderator') {
    const airlines = await db.collection('airlines').find({}).toArray();
    const airline = airlines.find((a) => a.code === target);
    if (!airline) {
      console.log('Airline not found. Codes in the database:', airlines.map((a) => a.code).join(', '));
      return;
    }
    update.assignedAirlineId = airline._id;
  }

  if (role === 'hotel_moderator') {
    const hotel = await db.collection('hotels').findOne({ name: target });
    if (!hotel) {
      console.log('Hotel not found. Pass the exact hotel name in quotes.');
      return;
    }
    update.assignedHotelId = hotel._id;
  }

  const result = await db
    .collection('users')
    .updateOne({ email: email.toLowerCase() }, { $set: update });
  if (result.matchedCount === 0) {
    console.log(`No user with email ${email}. Register it first.`);
    return;
  }
  console.log(`${email} is now ${role}. Log out and log in again.`);
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());