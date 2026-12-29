import { INestApplication, ValidationPipe } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { Role } from '@mdms/shared';
import { hashSync } from 'bcrypt';
import request = require('supertest');
import { UsersService } from '../users/users.service';
import { UsersRepository } from '../users/users.repository';
import { JwtAuthGuard } from './jwt-auth-guard';
import { AuthModule } from './auth.module';

describe('AuthController', () => {
  let app: INestApplication;

  const passwordHash = hashSync('password123', 10);

  const mockUsersService = {
    findByEmail: jest.fn(),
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
      providers: [{ provide: APP_GUARD, useClass: JwtAuthGuard }],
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
  });

  it('returns access_token on successful login', async () => {
    mockUsersService.findByEmail.mockResolvedValue({
      id: 'user-1',
      email: 'admin@mdms.local',
      passwordHash,
      role: 'ADMIN',
    });

    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'admin@mdms.local', password: 'password123' })
      .expect(201);

    expect(response.body.access_token).toEqual(expect.any(String));
  });

  it('returns 401 when password is incorrect', async () => {
    mockUsersService.findByEmail.mockResolvedValue({
      id: 'user-1',
      email: 'admin@mdms.local',
      passwordHash,
      role: 'ADMIN',
    });

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'admin@mdms.local', password: 'wrong-password' })
      .expect(401);
  });

  it('returns 401 on /auth/me when no token is provided', async () => {
    await request(app.getHttpServer()).get('/auth/me').expect(401);
  });

  it('returns 401 on /auth/me when token is invalid', async () => {
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', 'Bearer not-a-valid-token')
      .expect(401);
  });

  it('returns 403 on /auth/me when role is not allowed', async () => {
    mockUsersService.findByEmail.mockResolvedValue({
      id: 'user-2',
      email: 'customer@mdms.local',
      passwordHash,
      role: Role.CUSTOMER,
    });

    const loginResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'customer@mdms.local', password: 'password123' })
      .expect(201);

    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${loginResponse.body.access_token}`)
      .expect(403);
  });
});
