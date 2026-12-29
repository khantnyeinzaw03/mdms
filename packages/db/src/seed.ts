import { and, eq, isNull } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';
import { riders, users } from './schema';
import bcrypt from 'bcrypt';
import { CurrentStatus, Role, VehicleType } from '@mdms/shared';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema });

const DUMMY_RIDER_COUNT = 20;
const STATUSES = [
  CurrentStatus.AVAILABLE,
  CurrentStatus.BUSY,
  CurrentStatus.OFFLINE,
];
const VEHICLES = [VehicleType.BIKE, VehicleType.CAR, VehicleType.VAN];

async function main() {
  const passwordHash = await bcrypt.hash('password123', 10);

  await db
    .insert(users)
    .values([
      {
        email: 'admin@mdms.local',
        passwordHash,
        role: Role.ADMIN,
      },
      {
        email: 'rider@mdms.local',
        passwordHash,
        role: Role.RIDER,
      },
      ...Array.from({ length: DUMMY_RIDER_COUNT }, (_, i) => ({
        email: `rider${String(i + 1).padStart(2, '0')}@mdms.local`,
        passwordHash,
        role: Role.RIDER,
      })),
    ])
    .onConflictDoNothing();

  const [rider] = await db
    .select()
    .from(users)
    .where(eq(users.email, 'rider@mdms.local'));

  if (rider) {
    const existingRider = (
      await db.select().from(riders).where(eq(riders.userId, rider.id))
    ).at(0);
    if (!existingRider) {
      await db.insert(riders).values({
        vehicleType: VehicleType.BIKE,
        currentStatus: CurrentStatus.AVAILABLE,
        userId: rider.id,
      });
    }
  }

  // Create a rider profile for every RIDER user that doesn't have one yet,
  // in deterministic order so statuses/vehicles stay stable across re-runs.
  const ridersWithoutProfile = await db
    .select({ userId: users.id })
    .from(users)
    .leftJoin(riders, eq(riders.userId, users.id))
    .where(and(eq(users.role, Role.RIDER), isNull(riders.id)))
    .orderBy(users.email);

  if (ridersWithoutProfile.length > 0) {
    await db.insert(riders).values(
      ridersWithoutProfile.map(({ userId }, i) => ({
        userId,
        vehicleType: VEHICLES[(i + 1) % VEHICLES.length],
        currentStatus: STATUSES[i % STATUSES.length],
      })),
    );
  }

  console.log(
    `Seed complete (${ridersWithoutProfile.length} rider profile(s) created)`,
  );
}

main()
  .then(() => pool.end())
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
