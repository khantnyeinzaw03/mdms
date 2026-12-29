import { Module } from '@nestjs/common';
import { RidersController } from './riders.controller';
import { AppClientsModule } from '../app-clients/app-clients.module';

@Module({
  controllers: [RidersController],
  imports: [AppClientsModule],
})
export class RidersModule {}
