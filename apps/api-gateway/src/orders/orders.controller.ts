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
import { BaseController } from '@mdms/nest-common';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';

@UseGuards(RolesGuard)
@Roles(Role.ADMIN)
@Controller('orders')
export class OrdersController extends BaseController {
  constructor(@Inject('INGESTION_SERVICE') client: ClientProxy) {
    super(client);
  }

  @Post()
  create(
    @Body() createOrderDto: CreateOrderDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.send<unknown, CreateOrderPayload>(
      INGESTION_PATTERNS.CREATE_ORDER,
      { ...createOrderDto, triggeredBy: adminId },
    );
  }

  @Patch('assign/:orderId')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  assign(
    @Param('orderId') orderId: string,
    @Body() assignRiderDto: AssignRiderDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.send<unknown, AssignOrderPayload>(
      INGESTION_PATTERNS.ASSIGN_ORDER,
      {
        orderId,
        riderId: assignRiderDto.riderId,
        triggeredBy: adminId,
      },
    );
  }
}
