import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import {
  OrderStatus,
  canTransition,
  generateTrackingId,
  AssignOrderPayload,
  CreateOrderPayload,
  CurrentStatus,
} from '@mdms/shared';
import { orders, type Database } from '@mdms/db';
import { BaseService } from '@mdms/nest-common';
import { RpcException } from '@nestjs/microservices';
import { OrdersRepository } from './orders.repository';
import { StatusLogsRepository } from './status-logs.repository';
import { RidersRepository } from '../riders/riders.repository';

type NewOrder = typeof orders.$inferInsert;

@Injectable()
export class OrdersService extends BaseService<typeof orders> {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    protected readonly repository: OrdersRepository,
    private readonly ridersRepository: RidersRepository,
    private readonly statusLogsRepository: StatusLogsRepository,
  ) {
    super(repository);
  }

  async createOrder(createOrderPayload: CreateOrderPayload) {
    const trackingId = generateTrackingId();
    const newOrder: NewOrder = {
      trackingId,
      barcodeData: trackingId,
      currentStatus: OrderStatus.MANIFESTED,
      senderName: createOrderPayload.senderName,
      senderAddress: createOrderPayload.senderAddress,
      recipientName: createOrderPayload.recipientName,
      recipientAddress: createOrderPayload.recipientAddress,
      packageDetails: createOrderPayload.packageDetails ?? {},
      riderId: createOrderPayload.riderId ?? null,
    };

    return await this.db.transaction(async (tx) => {
      const order = await this.repository.create(newOrder, tx);
      if (!order) {
        throw new RpcException('Failed to create order');
      }
      await this.statusLogsRepository.create(
        {
          orderId: order.id,
          statusChanged: OrderStatus.MANIFESTED,
          triggeredBy: createOrderPayload.triggeredBy,
          timestamp: new Date(),
          remarks: `Order ${OrderStatus.MANIFESTED} by ${createOrderPayload.triggeredBy}`,
          signatureUrl: null,
        },
        tx,
      );
      return order;
    });
  }

  async assign(assignOrderPayload: AssignOrderPayload) {
    const { orderId, riderId, triggeredBy } = assignOrderPayload;

    return await this.db.transaction(async (tx) => {
      const order = await this.repository.findById(orderId, tx);
      if (!order) {
        throw new RpcException('Order not found');
      }
      if (order.riderId) {
        throw new RpcException('Order already has an assigned rider');
      }
      if (!canTransition(order.currentStatus, OrderStatus.PENDING_PICKUP)) {
        throw new RpcException(
          `Cannot assign an order in status ${order.currentStatus}`,
        );
      }

      const rider = await this.ridersRepository.findById(riderId, tx);
      if (!rider) {
        throw new RpcException('Rider not found');
      }
      // The DB column stores the same string values as the shared enum.
      if ((rider.currentStatus as CurrentStatus) !== CurrentStatus.AVAILABLE) {
        throw new RpcException(
          `Rider is ${rider.currentStatus}, not ${CurrentStatus.AVAILABLE}`,
        );
      }

      const updatedOrder = await this.repository.updateById(
        orderId,
        {
          riderId,
          currentStatus: OrderStatus.PENDING_PICKUP,
          updatedAt: new Date(),
        },
        tx,
      );
      if (!updatedOrder) {
        throw new RpcException('Failed to assign order');
      }

      await this.statusLogsRepository.create(
        {
          orderId,
          statusChanged: OrderStatus.PENDING_PICKUP,
          triggeredBy,
          timestamp: new Date(),
          remarks: `Order assigned to rider; ${order.currentStatus} → ${OrderStatus.PENDING_PICKUP} by ${triggeredBy}`,
          signatureUrl: null,
        },
        tx,
      );

      // Optimistic claim: only succeeds if the rider is still AVAILABLE,
      // so two concurrent assignments can't double-book the same rider.
      const claimedRiders = await this.ridersRepository.claimAsBusy(
        riderId,
        tx,
      );
      if (claimedRiders.length === 0) {
        throw new RpcException('Rider is no longer available');
      }

      return updatedOrder;
    });
  }
}
