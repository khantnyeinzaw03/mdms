import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { PublicTrackingServiceModule } from './public-tracking-service.module';

async function bootstrap() {
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    PublicTrackingServiceModule,
    {
      transport: Transport.TCP,
      options: {
        host: '0.0.0.0',
        port: Number(process.env.PUBLIC_TRACKING_SERVICE_PORT ?? 3002),
      },
    },
  );
  app.enableShutdownHooks();
  await app.listen();
}
bootstrap();
