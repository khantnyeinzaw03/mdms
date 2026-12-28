import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { ConfigService } from '@nestjs/config';
import { IngestionServiceModule } from './ingestion-service.module';

async function bootstrap() {
  const configService = new ConfigService();
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    IngestionServiceModule,
    {
      transport: Transport.TCP,
      options: {
        host: '0.0.0.0',
        port: Number(configService.get('INGESTION_SERVICE_PORT', 3001)),
      },
    },
  );
  app.enableShutdownHooks();
  await app.listen();
}
bootstrap();
