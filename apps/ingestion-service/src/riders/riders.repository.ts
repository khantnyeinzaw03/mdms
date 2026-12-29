import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import { riders, type Database, type DbExecutor } from '@mdms/db';
import { BaseRepository } from '@mdms/nest-common';
import { CurrentStatus } from '@mdms/shared';

export type Rider = typeof riders.$inferSelect;

@Injectable()
export class RidersRepository extends BaseRepository<typeof riders> {
  constructor(@InjectDrizzle() db: Database) {
    super(db, riders);
  }

  listAvailable(): Promise<Rider[]> {
    return this.db
      .select()
      .from(riders)
      .where(eq(riders.currentStatus, CurrentStatus.AVAILABLE));
  }

  /**
   * Optimistic claim: only succeeds if the rider is still AVAILABLE, so two
   * concurrent assignments can't double-book the same rider. Run inside a
   * transaction — an empty result rolls the whole assignment back.
   */
  claimAsBusy(riderId: string, tx?: DbExecutor): Promise<Rider[]> {
    return this.exec(tx)
      .update(riders)
      .set({ currentStatus: CurrentStatus.BUSY })
      .where(
        and(
          eq(riders.id, riderId),
          eq(riders.currentStatus, CurrentStatus.AVAILABLE),
        ),
      )
      .returning();
  }
}
