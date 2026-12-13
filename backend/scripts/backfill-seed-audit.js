// Adds SEED_DATA audit entries for seeded hotels, airlines and users.
// Safe to re-run: records that already have an entry are skipped.
// Run from the project root: node backend\scripts\backfill-seed-audit.js

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const mongoose = require('mongoose');

const SEED_ACTION = 'SEED_DATA';

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set in backend\\.env');

  await mongoose.connect(uri);
  const db = mongoose.connection.db;

  const admin = await db.collection('users').findOne({ role: 'admin' });
  if (!admin) throw new Error('No admin user found. Run the seed first.');

  const sources = [
    { collection: 'hotels', targetType: 'hotel', filter: {}, label: (d) => d.name },
    { collection: 'airlines', targetType: 'airline', filter: {}, label: (d) => d.name },
    {
      collection: 'users',
      targetType: 'User',
      filter: { role: { $ne: 'admin' } },
      label: (d) => d.email,
    },
  ];

  const auditlogs = db.collection('auditlogs');
  let added = 0;

  for (const source of sources) {
    const docs = await db
      .collection(source.collection)
      .find(source.filter)
      .toArray();

    for (const doc of docs) {
      const exists = await auditlogs.findOne({
        action: SEED_ACTION,
        targetId: doc._id,
      });

      if (exists) continue;

      const when = doc.createdAt || new Date();

      await auditlogs.insertOne({
        adminId: admin._id,
        adminEmail: admin.email,
        action: SEED_ACTION,
        targetId: doc._id,
        targetType: source.targetType,
        details: { seeded: true, label: source.label(doc) },
        createdAt: when,
        updatedAt: when,
      });

      added++;
    }
  }

  console.log(`Added ${added} SEED_DATA audit entries.`);
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());