import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { statusLogs, type Database } from '@mdms/db';
import { BaseRepository } from '@mdms/nest-common';

@Injectable()
export class StatusLogsRepository extends BaseRepository<typeof statusLogs> {
  constructor(@InjectDrizzle() db: Database) {
    super(db, statusLogs);
  }
}
