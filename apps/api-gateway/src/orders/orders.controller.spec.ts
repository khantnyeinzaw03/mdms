import { INestApplication, ValidationPipe } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { INGESTION_PATTERNS, Role } from '@mdms/shared';
import { hashSync } from 'bcrypt';
import { of } from 'rxjs';
import request = require('supertest');
import { UsersService } from '../users/users.service';
import { UsersRepository } from '../users/users.repository';
import { JwtAuthGuard } from '../auth/jwt-auth-guard';
import { AuthModule } from '../auth/auth.module';
import { OrdersController } from './orders.controller';

describe('OrdersController', () => {
  let app: INestApplication;

  const passwordHash = hashSync('password123', 10);

  const mockUsersService = {
    findByEmail: jest.fn(),
  };

  const ingestionClient = {
    send: jest.fn(),
    connect: jest.fn().mockResolvedValue(undefined),
  };

  const orderBody = {
    senderName: 'Alice Sender',
    senderAddress: '12 Insein Rd, Yangon',
    recipientName: 'Bob Recipient',
    recipientAddress: '45 Pyay Rd, Yangon',
    packageDetails: { weightKg: 2, itemType: 'documents' },
  };

  const createdOrder = {
    id: '11111111-1111-4111-8111-111111111111',
    trackingId: 'abcdef0123456789abcdef0123456789',
    barcodeData: 'abcdef0123456789abcdef0123456789',
    currentStatus: 'MANIFESTED',
    ...orderBody,
    riderId: null,
  };

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-secret';

    const module: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ JWT_SECRET: 'test-secret' })],
        }),
        AuthModule,
      ],
      controllers: [OrdersController],
      providers: [
        { provide: 'INGESTION_SERVICE', useValue: ingestionClient },
        { provide: APP_GUARD, useClass: JwtAuthGuard },
      ],
    })
      .overrideProvider(UsersService)
      .useValue(mockUsersService)
      .overrideProvider(UsersRepository)
      .useValue({ findByEmail: jest.fn() })
      .compile();

    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    ingestionClient.send.mockReturnValue(of(createdOrder));
  });

  async function loginAs(email: string, role: Role, id: string) {
    mockUsersService.findByEmail.mockResolvedValue({
      id,
      email,
      passwordHash,
      role,
    });

    const loginResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: 'password123' })
      .expect(201);

    return loginResponse.body.access_token as string;
  }

  it('returns 401 when no token is provided', async () => {
    await request(app.getHttpServer())
      .post('/orders')
      .send(orderBody)
      .expect(401);
  });

  it('returns 403 when role is RIDER', async () => {
    const token = await loginAs('rider@mdms.local', Role.RIDER, 'rider-1');

    await request(app.getHttpServer())
      .post('/orders')
      .set('Authorization', `Bearer ${token}`)
      .send(orderBody)
      .expect(403);

    expect(ingestionClient.send).not.toHaveBeenCalled();
  });

  it('forwards CREATE_ORDER to ingestion with triggeredBy for ADMIN', async () => {
    const token = await loginAs('admin@mdms.local', Role.ADMIN, 'admin-1');

    const response = await request(app.getHttpServer())
      .post('/orders')
      .set('Authorization', `Bearer ${token}`)
      .send(orderBody)
      .expect(201);

    expect(response.body).toEqual(createdOrder);
    expect(ingestionClient.send).toHaveBeenCalledWith(
      INGESTION_PATTERNS.CREATE_ORDER,
      {
        triggeredBy: 'admin-1',
        ...orderBody,
      },
    );
  });

  it('returns 400 when required fields are missing', async () => {
    const token = await loginAs('admin@mdms.local', Role.ADMIN, 'admin-1');

    await request(app.getHttpServer())
      .post('/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ senderName: 'Alice' })
      .expect(400);

    expect(ingestionClient.send).not.toHaveBeenCalled();
  });
});
