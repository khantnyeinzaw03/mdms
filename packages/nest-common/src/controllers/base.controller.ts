import { OnApplicationBootstrap } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';

/**
 * Base for controllers that proxy HTTP requests to a worker over TCP
 * (NestJS microservices). Holds the ClientProxy, eagerly connects on
 * bootstrap, and exposes a one-line `send()` for handlers.
 */
export abstract class BaseController implements OnApplicationBootstrap {
  constructor(protected readonly client: ClientProxy) {}

  async onApplicationBootstrap() {
    try {
      await this.client.connect();
    } catch {
      // The worker may not be up yet; send() reconnects on demand.
    }
  }

  protected send<TResponse, TPayload = unknown>(
    pattern: string,
    payload: TPayload,
  ): Promise<TResponse> {
    return firstValueFrom(
      this.client.send<TResponse, TPayload>(pattern, payload),
    );
  }
}
