import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { IngestionServiceModule } from './ingestion-service.module';

async function bootstrap() {
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    IngestionServiceModule,
    {
      transport: Transport.TCP,
      options: {
        host: '0.0.0.0',
        port: Number(process.env.INGESTION_SERVICE_PORT ?? 3001),
      },
    },
  );
  app.enableShutdownHooks();
  await app.listen();
}
bootstrap();
