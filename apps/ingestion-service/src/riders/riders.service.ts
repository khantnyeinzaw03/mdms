import { Injectable } from '@nestjs/common';
import { riders } from '@mdms/db';
import { BaseService } from '@mdms/nest-common';
import { RidersRepository, type Rider } from './riders.repository';

@Injectable()
export class RidersService extends BaseService<typeof riders> {
  constructor(protected readonly repository: RidersRepository) {
    super(repository);
  }

  listAll(): Promise<Rider[]> {
    return this.repository.listAvailable();
  }
}
