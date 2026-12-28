import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import { users, type Database } from '@mdms/db';

export type User = typeof users.$inferSelect;

@Injectable()
export class UsersService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async findOne(email: string) {
    const result = await this.db.query.users.findFirst({
      where: eq(users.email, email),
    });
    return result;
  }

  async findById(id: string) {
    const result = await this.db.query.users.findFirst({
      where: eq(users.id, id),
    });
    return result;
  }
}
