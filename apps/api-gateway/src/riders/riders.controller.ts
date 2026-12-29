import { INGESTION_PATTERNS } from '@mdms/shared';
import { Controller, Get, Inject } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';

@Controller('riders')
export class RidersController {
  constructor(
    @Inject('INGESTION_SERVICE') private readonly client: ClientProxy,
  ) {}

  @Get()
  listAll() {
    return firstValueFrom(this.client.send(INGESTION_PATTERNS.LIST_RIDERS, {}));
  }
}
