import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';
import { riders, users } from './schema';
import bcrypt from 'bcrypt';
import { CurrentStatus, VehicleType } from '@mdms/shared';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema });

async function main() {
  await db
    .insert(users)
    .values([
      {
        email: 'admin@mdms.local',
        passwordHash: await bcrypt.hash('password123', 10),
        role: 'ADMIN',
      },
      {
        email: 'rider@mdms.local',
        passwordHash: await bcrypt.hash('password123', 10),
        role: 'RIDER',
      },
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
  console.log('Seed complete');
}

main()
  .then(() => pool.end())
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
