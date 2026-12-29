import {
  pgTable,
  text,
  timestamp,
  uuid,
  jsonb,
  pgEnum,
} from 'drizzle-orm/pg-core';
import { riders } from './riders';
import type { OrderStatus } from '@mdms/shared';

export const orderStatusEnum = pgEnum('order_status', [
  'MANIFESTED',
  'PENDING_PICKUP',
  'NOT_PICKED_UP',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'DELIVERY_FAILED',
]);

export const orders = pgTable('orders', {
  id: uuid('id').primaryKey().defaultRandom(),
  trackingId: text('tracking_id').unique().notNull(),
  barcodeData: text('barcode_data').notNull(),
  currentStatus: orderStatusEnum('current_status')
    .$type<OrderStatus>()
    .notNull(),
  riderId: uuid('rider_id').references(() => riders.id),
  senderName: text('sender_name').notNull(),
  senderAddress: text('sender_address').notNull(),
  recipientName: text('recipient_name').notNull(),
  recipientAddress: text('recipient_address').notNull(),
  packageDetails: jsonb('package_details'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
