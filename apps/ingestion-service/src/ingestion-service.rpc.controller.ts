import { Controller } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
import { INGESTION_PATTERNS } from '@mdms/shared';

@Controller()
export class IngestionServiceController {
  @MessagePattern(INGESTION_PATTERNS.PING)
  ping() {
    return { ok: true, service: 'ingestion' };
  }
}
