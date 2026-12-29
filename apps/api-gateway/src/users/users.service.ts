import { Injectable } from '@nestjs/common';
import { users } from '@mdms/db';
import { BaseService } from '@mdms/nest-common';
import { UsersRepository } from './users.repository';

export type User = typeof users.$inferSelect;

@Injectable()
export class UsersService extends BaseService<typeof users> {
  constructor(protected readonly repository: UsersRepository) {
    super(repository);
  }

  async findByEmail(email: string) {
    return this.repository.findByEmail(email);
  }
}
