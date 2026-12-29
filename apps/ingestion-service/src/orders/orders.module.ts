import { Module } from '@nestjs/common';
import { OrdersController } from './orders.rpc.controller';
import { OrdersService } from './orders.service';
import { OrdersRepository } from './orders.repository';
import { StatusLogsRepository } from './status-logs.repository';
import { RidersModule } from '../riders/riders.module';

@Module({
  controllers: [OrdersController],
  providers: [OrdersService, OrdersRepository, StatusLogsRepository],
  imports: [RidersModule],
})
export class OrdersModule {}
