import { OrderStatus, CurrentStatus } from '@mdms/shared';
import { RpcException } from '@nestjs/microservices';
import type { Database, DbExecutor } from '@mdms/db';

jest.mock('@mdms/shared', () => {
  const actual = jest.requireActual('@mdms/shared');
  return {
    ...actual,
    generateTrackingId: jest.fn(() => 'abcdef0123456789abcdef0123456789'),
  };
});

import { OrdersService } from './orders.service';
import { generateTrackingId } from '@mdms/shared';
import { OrdersRepository } from './orders.repository';
import { StatusLogsRepository } from './status-logs.repository';
import { RidersRepository } from '../riders/riders.repository';

describe('OrdersService', () => {
  const tx = { marker: 'tx' } as unknown as DbExecutor;

  const ordersRepository = {
    create: jest.fn(),
    findById: jest.fn(),
    updateById: jest.fn(),
  };
  const ridersRepository = {
    findById: jest.fn(),
    claimAsBusy: jest.fn(),
  };
  const statusLogsRepository = {
    create: jest.fn(),
  };

  const db = {
    transaction: jest.fn(async (cb: (t: DbExecutor) => unknown) => cb(tx)),
  } as unknown as Database;

  const service = new OrdersService(
    db,
    ordersRepository as unknown as OrdersRepository,
    ridersRepository as unknown as RidersRepository,
    statusLogsRepository as unknown as StatusLogsRepository,
  );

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

  describe('createOrder', () => {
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

    it('inserts MANIFESTED order and status log in one transaction', async () => {
      ordersRepository.create.mockResolvedValue(created);

      await expect(service.createOrder(payload)).resolves.toEqual(created);

      expect(db.transaction).toHaveBeenCalledTimes(1);
      expect(ordersRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          trackingId: 'abcdef0123456789abcdef0123456789',
          barcodeData: 'abcdef0123456789abcdef0123456789',
          currentStatus: OrderStatus.MANIFESTED,
          riderId: null,
          senderName: payload.senderName,
          packageDetails: payload.packageDetails,
        }),
        tx,
      );
      expect(statusLogsRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          orderId: 'order-1',
          statusChanged: OrderStatus.MANIFESTED,
          triggeredBy: 'admin-1',
        }),
        tx,
      );
    });

    it('throws RpcException when order insert returns nothing', async () => {
      ordersRepository.create.mockResolvedValue(undefined);

      await expect(service.createOrder(payload)).rejects.toBeInstanceOf(
        RpcException,
      );
      expect(statusLogsRepository.create).not.toHaveBeenCalled();
    });
  });

  describe('assign', () => {
    const assignPayload = {
      orderId: 'order-1',
      riderId: 'rider-1',
      triggeredBy: 'admin-1',
    };

    const manifestOrder: {
      id: string;
      currentStatus: OrderStatus;
      riderId: string | null;
    } = {
      id: 'order-1',
      currentStatus: OrderStatus.MANIFESTED,
      riderId: null,
    };
    const availableRider = {
      id: 'rider-1',
      currentStatus: CurrentStatus.AVAILABLE,
    };

    function mockHappyPath({
      order = manifestOrder,
      rider = availableRider,
      claimedRiders = [availableRider] as unknown[] | undefined,
    }: {
      order?: typeof manifestOrder | null;
      rider?: { id: string; currentStatus: string };
      claimedRiders?: unknown[];
    } = {}) {
      const updatedOrder = { ...order, riderId: 'rider-1' };
      ordersRepository.findById.mockResolvedValue(order);
      ordersRepository.updateById.mockResolvedValue(updatedOrder);
      ridersRepository.findById.mockResolvedValue(rider);
      ridersRepository.claimAsBusy.mockResolvedValue(claimedRiders ?? []);
      return updatedOrder;
    }

    it('assigns the rider, moves order to PENDING_PICKUP, logs and claims rider in one transaction', async () => {
      const updatedOrder = mockHappyPath();

      await expect(service.assign(assignPayload)).resolves.toEqual(
        updatedOrder,
      );

      expect(db.transaction).toHaveBeenCalledTimes(1);
      expect(ordersRepository.updateById).toHaveBeenCalledWith(
        'order-1',
        expect.objectContaining({
          riderId: 'rider-1',
          currentStatus: OrderStatus.PENDING_PICKUP,
        }),
        tx,
      );
      expect(statusLogsRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          orderId: 'order-1',
          statusChanged: OrderStatus.PENDING_PICKUP,
          triggeredBy: 'admin-1',
        }),
        tx,
      );
      expect(ridersRepository.claimAsBusy).toHaveBeenCalledWith('rider-1', tx);
    });

    it('rolls back when the rider was claimed by a concurrent assignment', async () => {
      mockHappyPath({ claimedRiders: [] });

      await expect(service.assign(assignPayload)).rejects.toBeInstanceOf(
        RpcException,
      );
    });

    it('throws RpcException when the rider is not AVAILABLE', async () => {
      mockHappyPath({
        rider: { id: 'rider-1', currentStatus: 'OFFLINE' },
      });

      await expect(service.assign(assignPayload)).rejects.toBeInstanceOf(
        RpcException,
      );
      expect(ordersRepository.updateById).not.toHaveBeenCalled();
    });

    it('throws RpcException when the order does not exist', async () => {
      mockHappyPath({ order: null });

      await expect(service.assign(assignPayload)).rejects.toBeInstanceOf(
        RpcException,
      );
      expect(ordersRepository.updateById).not.toHaveBeenCalled();
    });

    it('throws RpcException when the order already has a rider', async () => {
      mockHappyPath({ order: { ...manifestOrder, riderId: 'other-rider' } });

      await expect(service.assign(assignPayload)).rejects.toBeInstanceOf(
        RpcException,
      );
      expect(ordersRepository.updateById).not.toHaveBeenCalled();
    });
  });
});
