import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DrizzleModule } from '@nestjs/drizzle';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from '@mdms/db';
import { IngestionServiceController } from './ingestion-service.rpc.controller';
import { OrdersModule } from './orders/orders.module';
import { RidersModule } from './riders/riders.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    DrizzleModule.forRootAsync({
      useFactory: (configService: ConfigService) => ({
        drizzle,
        connection: configService.getOrThrow<string>('DATABASE_URL'),
        schema,
      }),
      inject: [ConfigService],
    }),
    OrdersModule,
    RidersModule,
  ],
  controllers: [IngestionServiceController],
})
export class IngestionServiceModule {}
