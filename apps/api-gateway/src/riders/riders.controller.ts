import { INGESTION_PATTERNS, Role } from '@mdms/shared';
import { Controller, Get, Inject, UseGuards } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { BaseController } from '@mdms/nest-common';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@Controller('riders')
export class RidersController extends BaseController {
  constructor(@Inject('INGESTION_SERVICE') client: ClientProxy) {
    super(client);
  }

  @Get()
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  listAll() {
    return this.send(INGESTION_PATTERNS.LIST_RIDERS, {});
  }
}
