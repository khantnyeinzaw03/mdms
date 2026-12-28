import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import {
  OrderStatus,
  generateTrackingId,
  CreateOrderPayload,
} from '@mdms/shared';
import { orders, statusLogs, type Database } from '@mdms/db';
import { RpcException } from '@nestjs/microservices';

@Injectable()
export class OrdersService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async create(createOrderPayload: CreateOrderPayload) {
    const trackingId = generateTrackingId();
    const newOrder: typeof orders.$inferInsert = {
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
      const order = (await tx.insert(orders).values(newOrder).returning()).at(
        0,
      );
      if (!order) {
        throw new RpcException('Failed to create order');
      }
      await tx.insert(statusLogs).values({
        orderId: order.id,
        statusChanged: OrderStatus.MANIFESTED,
        triggeredBy: createOrderPayload.triggeredBy,
        timestamp: new Date(),
        remarks: `Order ${OrderStatus.MANIFESTED} by ${createOrderPayload.triggeredBy}`,
        signatureUrl: null,
      });
      return order;
    });
  }
}
