import { Controller } from '@nestjs/common';
import { RidersService } from './riders.service';
import { MessagePattern } from '@nestjs/microservices';
import { INGESTION_PATTERNS } from '@mdms/shared';

@Controller('riders')
export class RidersController {
  constructor(private readonly ridersService: RidersService) {}

  @MessagePattern(INGESTION_PATTERNS.LIST_RIDERS)
  async listAll() {
    return this.ridersService.listAll();
  }
}
