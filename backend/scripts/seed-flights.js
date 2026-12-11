const mongoose = require('mongoose');

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set');

  await mongoose.connect(uri);
  const db = mongoose.connection.db;

  const cai = await db.collection('airports').findOne({ iataCode: 'CAI' });
  const dxb = await db.collection('airports').findOne({ iataCode: 'DXB' });

  if (!cai || !dxb) throw new Error('CAI or DXB airport not found');

  let airline = await db.collection('airlines').findOne({});
  if (!airline) {
    const result = await db.collection('airlines').insertOne({
      name: 'Seed Air',
      code: 'SD',
      pricePerExtraBag: 50,
      maxExtraBagsPerPassenger: 2,
      createdAt: new Date(),
      updatedAt: new Date(),
      __v: 0,
    });
    airline = { _id: result.insertedId };
    console.log('Created placeholder airline Seed Air');
  }

  const flights = db.collection('flights');

  await flights.deleteMany({ flightNumber: { $in: ['TEST101', 'TEST102'] } });
  await flights.deleteMany({ flightNumber: /^SEED/ });

  const makeCabins = (economyAvailable) => [
    {
      cabinClass: 'Economy',
      available: economyAvailable,
      capacity: 100,
      price: 250,
      freeBaggageAllowance: 1,
      maxBaggageWeightKg: 23,
      freeBags: 1,
      maxBagWeightKg: 23,
    },
    {
      cabinClass: 'Business',
      available: 10,
      capacity: 20,
      price: 900,
      freeBaggageAllowance: 2,
      maxBaggageWeightKg: 32,
      freeBags: 2,
      maxBagWeightKg: 32,
    },
  ];

  function makeFlight(flightNumber, from, to, departureUtc, durationHours) {
    const departureTime = new Date(departureUtc);
    const arrivalTime = new Date(
      departureTime.getTime() + durationHours * 60 * 60 * 1000,
    );

    return {
      flightNumber,
      airlineId: airline._id,
      departureAirportId: from._id,
      arrivalAirportId: to._id,
      departureTime,
      arrivalTime,
      departureAt: departureTime,
      extraBagPrice: 50,
      maxExtraBagsPerPassenger: 2,
      status: 'Scheduled',
      cabins: makeCabins(10),
      cancellationTiers: [],
      createdAt: new Date(),
      updatedAt: new Date(),
      __v: 0,
    };
  }

  const docs = [
    makeFlight('SEED101', cai, dxb, '2026-12-12T08:00:00Z', 4),
    makeFlight('SEED102', cai, dxb, '2026-12-12T13:00:00Z', 4),
    makeFlight('SEED201', dxb, cai, '2026-12-13T09:00:00Z', 4),
  ];

  await flights.insertMany(docs);
  console.log(`Inserted ${docs.length} flights`);
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());