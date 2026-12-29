import { Module } from '@nestjs/common';
import { RidersController } from './riders.rpc.controller';
import { RidersService } from './riders.service';
import { RidersRepository } from './riders.repository';

@Module({
  controllers: [RidersController],
  providers: [RidersService, RidersRepository],
  exports: [RidersRepository],
})
export class RidersModule {}
