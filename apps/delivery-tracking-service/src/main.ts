import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { ConfigService } from '@nestjs/config';
import { DeliveryTrackingServiceModule } from './delivery-tracking-service.module';

async function bootstrap() {
  const configService = new ConfigService();
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    DeliveryTrackingServiceModule,
    {
      transport: Transport.TCP,
      options: {
        host: '0.0.0.0',
        port: Number(configService.get('DELIVERY_TRACKING_SERVICE_PORT', 3003)),
      },
    },
  );
  app.enableShutdownHooks();
  await app.listen();
}
bootstrap();
