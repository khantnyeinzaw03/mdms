import {
  AssignRiderDto,
  AssignOrderPayload,
  CreateOrderDto,
  CreateOrderPayload,
  INGESTION_PATTERNS,
  Role,
} from '@mdms/shared';
import {
  Body,
  Controller,
  Inject,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import { JwtAuthGuard } from '../auth/jwt-auth-guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';

@Controller('orders')
export class OrdersController {
  constructor(
    @Inject('INGESTION_SERVICE') private readonly client: ClientProxy,
  ) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  create(
    @Body() createOrderDto: CreateOrderDto,
    @CurrentUser('id') adminId: string,
  ) {
    return firstValueFrom(
      this.client.send<unknown, CreateOrderPayload>(
        INGESTION_PATTERNS.CREATE_ORDER,
        { ...createOrderDto, triggeredBy: adminId },
      ),
    );
  }

  @Patch('assign/:orderId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  assign(
    @Param('orderId') orderId: string,
    @Body() assignRiderDto: AssignRiderDto,
    @CurrentUser('id') adminId: string,
  ) {
    return firstValueFrom(
      this.client.send<unknown, AssignOrderPayload>(
        INGESTION_PATTERNS.ASSIGN_ORDER,
        {
          orderId,
          riderId: assignRiderDto.riderId,
          triggeredBy: adminId,
        },
      ),
    );
  }
}
