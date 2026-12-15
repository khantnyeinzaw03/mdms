import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { DeliveryTrackingServiceModule } from './delivery-tracking-service.module';

async function bootstrap() {
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    DeliveryTrackingServiceModule,
    {
      transport: Transport.TCP,
      options: {
        host: '0.0.0.0',
        port: Number(process.env.DELIVERY_TRACKING_SERVICE_PORT ?? 3003),
      },
    },
  );
  app.enableShutdownHooks();
  await app.listen();
}
bootstrap();
