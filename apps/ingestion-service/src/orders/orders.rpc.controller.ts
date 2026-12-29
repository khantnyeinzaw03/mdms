import { Controller } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { MessagePattern, Payload } from '@nestjs/microservices';
import {
  INGESTION_PATTERNS,
  AssignOrderPayload,
  CreateOrderPayload,
} from '@mdms/shared';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @MessagePattern(INGESTION_PATTERNS.CREATE_ORDER)
  async create(@Payload() createOrderPayload: CreateOrderPayload) {
    return await this.ordersService.createOrder(createOrderPayload);
  }

  @MessagePattern(INGESTION_PATTERNS.ASSIGN_ORDER)
  async assign(@Payload() assignOrderPayload: AssignOrderPayload) {
    return await this.ordersService.assign(assignOrderPayload);
  }
}
