import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import { users, type Database } from '@mdms/db';
import { BaseRepository } from '@mdms/nest-common';

@Injectable()
export class UsersRepository extends BaseRepository<typeof users> {
  constructor(@InjectDrizzle() db: Database) {
    super(db, users);
  }

  async findByEmail(email: string) {
    return this.findOne(eq(users.email, email));
  }
}
