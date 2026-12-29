import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { orders, type Database } from '@mdms/db';
import { BaseRepository } from '@mdms/nest-common';

@Injectable()
export class OrdersRepository extends BaseRepository<typeof orders> {
  constructor(@InjectDrizzle() db: Database) {
    super(db, orders);
  }
}
