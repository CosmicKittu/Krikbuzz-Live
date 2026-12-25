import { pathToFileURL } from 'node:url';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { config } from '../src/config.js';
import { User } from '../src/models/User.js';
import { Match } from '../src/models/Match.js';
import { seedSampleMatches } from './sampleMatches.js';

const BCRYPT_ROUNDS = 10;

export const DEMO_TEAMS = [
  {
    name: 'Mumbai Mavericks',
    shortName: 'MUM',
    players: [
      'R. Sharma',
      'I. Kishan',
      'S. Yadav',
      'T. Varma',
      'H. Pandya',
      'N. Dhir',
      'M. Santner',
      'D. Chahar',
      'J. Bumrah',
      'T. Boult',
      'A. Madhwal',
    ],
  },
  {
    name: 'Bengaluru Blasters',
    shortName: 'BLR',
    players: [
      'V. Kohli',
      'P. Salt',
      'R. Patidar',
      'L. Livingstone',
      'J. Sharma',
      'T. David',
      'K. Pandya',
      'B. Kumar',
      'J. Hazlewood',
      'Y. Dayal',
      'S. Sharma',
    ],
  },
];

/** Public test login. Its password is in the repo, so it must only exist on a local database. */
export const MOCK_ADMIN = {
  email: 'demo.admin@krikbuzz.live',
  password: 'demo-admin-123',
  name: 'Demo Admin',
};

export function canSeedMockAdmin({ nodeEnv, mongodbUri }) {
  const isLocal = /^mongodb:\/\/(?:[^@/]*@)?(?:127\.0\.0\.1|localhost)(?::\d+)?(?:[/?]|$)/.test(mongodbUri);
  return nodeEnv !== 'production' && isLocal;
}

async function seedMockAdmin() {
  const passwordHash = await bcrypt.hash(MOCK_ADMIN.password, BCRYPT_ROUNDS);
  await User.updateOne(
    { email: MOCK_ADMIN.email },
    { $set: { name: MOCK_ADMIN.name, passwordHash, role: 'admin' } },
    { upsert: true }
  );
}

export async function seedDatabase() {
  const passwordHash = await bcrypt.hash(config.adminPassword, BCRYPT_ROUNDS);

  const admin = await User.findOneAndUpdate(
    { email: config.adminEmail },
    {
      $setOnInsert: {
        email: config.adminEmail,
        name: 'Krikbuzz Admin',
        passwordHash,
      },
      $set: {
        role: 'admin',
      },
    },
    { upsert: true, new: true }
  );

  const match = await Match.findOneAndUpdate(
    { matchId: 'demo' },
    {
      $setOnInsert: {
        matchId: 'demo',
        title: 'Mumbai Mavericks vs Bengaluru Blasters',
        teams: DEMO_TEAMS,
        status: 'live',
        oversPerInnings: config.demoOvers,
        cycle: 1,
        lastSeq: 0,
      },
    },
    { upsert: true, new: true }
  );

  return { admin, match };
}

async function run() {
  await mongoose.connect(config.mongodbUri);
  try {
    const { admin, match } = await seedDatabase();
    await seedSampleMatches();
    if (canSeedMockAdmin(config)) {
      await seedMockAdmin();
      console.log(`Mock admin (local only): ${MOCK_ADMIN.email} / ${MOCK_ADMIN.password}`);
    }
    console.log(`Seed complete: admin=${admin.email} (${admin.role}), match=${match.matchId}`);
  } finally {
    await mongoose.disconnect();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
}
