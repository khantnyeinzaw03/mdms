import { OrderStatus } from '@mdms/shared';
import { RpcException } from '@nestjs/microservices';
import type { Database } from '@mdms/db';

jest.mock('@mdms/shared', () => {
  const actual = jest.requireActual('@mdms/shared');
  return {
    ...actual,
    generateTrackingId: jest.fn(() => 'abcdef0123456789abcdef0123456789'),
  };
});

import { OrdersService } from './orders.service';
import { generateTrackingId } from '@mdms/shared';

describe('OrdersService', () => {
  const mockTransaction = jest.fn();
  const service = new OrdersService({
    transaction: mockTransaction,
  } as unknown as Database);

  const payload = {
    triggeredBy: 'admin-1',
    senderName: 'Alice Sender',
    senderAddress: '12 Insein Rd, Yangon',
    recipientName: 'Bob Recipient',
    recipientAddress: '45 Pyay Rd, Yangon',
    packageDetails: { weightKg: 2 },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (generateTrackingId as jest.Mock).mockReturnValue(
      'abcdef0123456789abcdef0123456789',
    );
  });

  it('inserts MANIFESTED order and status log in one transaction', async () => {
    const created = {
      id: 'order-1',
      trackingId: 'abcdef0123456789abcdef0123456789',
      barcodeData: 'abcdef0123456789abcdef0123456789',
      currentStatus: OrderStatus.MANIFESTED,
      riderId: null,
      senderName: payload.senderName,
      senderAddress: payload.senderAddress,
      recipientName: payload.recipientName,
      recipientAddress: payload.recipientAddress,
      packageDetails: payload.packageDetails,
    };

    const statusValues = jest.fn().mockResolvedValue(undefined);
    const orderReturning = jest.fn().mockResolvedValue([created]);
    const orderValues = jest
      .fn()
      .mockReturnValue({ returning: orderReturning });
    const insert = jest
      .fn()
      .mockReturnValueOnce({ values: orderValues })
      .mockReturnValueOnce({ values: statusValues });

    mockTransaction.mockImplementation(
      async (cb: (tx: { insert: typeof insert }) => unknown) => cb({ insert }),
    );

    await expect(service.create(payload)).resolves.toEqual(created);

    expect(mockTransaction).toHaveBeenCalledTimes(1);
    expect(orderValues).toHaveBeenCalledWith(
      expect.objectContaining({
        trackingId: 'abcdef0123456789abcdef0123456789',
        barcodeData: 'abcdef0123456789abcdef0123456789',
        currentStatus: OrderStatus.MANIFESTED,
        riderId: null,
        senderName: payload.senderName,
        packageDetails: payload.packageDetails,
      }),
    );
    expect(statusValues).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: 'order-1',
        statusChanged: OrderStatus.MANIFESTED,
        triggeredBy: 'admin-1',
      }),
    );
  });

  it('throws RpcException when order insert returns nothing', async () => {
    const insert = jest.fn().mockReturnValue({
      values: jest.fn().mockReturnValue({
        returning: jest.fn().mockResolvedValue([]),
      }),
    });

    mockTransaction.mockImplementation(
      async (cb: (tx: { insert: typeof insert }) => unknown) => cb({ insert }),
    );

    await expect(service.create(payload)).rejects.toBeInstanceOf(RpcException);
  });
});
