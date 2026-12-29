import { Controller, Get, Inject } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import {
  DELIVERY_TRACKING_PATTERNS,
  INGESTION_PATTERNS,
  NOTIFICATION_PATTERNS,
  PUBLIC_TRACKING_PATTERNS,
} from '@mdms/shared';
import { Public } from '../auth/public.decorator';

@Public()
@Controller('health')
export class HealthController {
  constructor(
    @Inject('DELIVERY_TRACKING_SERVICE')
    private readonly deliveryTrackingClient: ClientProxy,
    @Inject('INGESTION_SERVICE') private readonly ingestionClient: ClientProxy,
    @Inject('NOTIFICATION_SERVICE')
    private readonly notificationClient: ClientProxy,
    @Inject('PUBLIC_TRACKING_SERVICE')
    private readonly publicTrackingClient: ClientProxy,
  ) {}

  @Get('delivery-tracking')
  checkDeliveryTracking() {
    return firstValueFrom(
      this.deliveryTrackingClient.send(DELIVERY_TRACKING_PATTERNS.PING, {}),
    );
  }

  @Get('ingestion')
  checkIngestion() {
    return firstValueFrom(
      this.ingestionClient.send(INGESTION_PATTERNS.PING, {}),
    );
  }

  @Get('notification')
  checkNotification() {
    return firstValueFrom(
      this.notificationClient.send(NOTIFICATION_PATTERNS.PING, {}),
    );
  }

  @Get('public-tracking')
  checkPublicTracking() {
    return firstValueFrom(
      this.publicTrackingClient.send(PUBLIC_TRACKING_PATTERNS.PING, {}),
    );
  }
}
