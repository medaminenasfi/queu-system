import type { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { Redis } from 'ioredis';
import type { Server, ServerOptions } from 'socket.io';

/** Lets several API processes share the same rooms, and only accepts our own websites. */
export class RedisIoAdapter extends IoAdapter {
  private clients: Redis[] = [];

  constructor(
    private readonly app: INestApplicationContext,
    private readonly origins: string[],
  ) {
    super(app);
  }

  override createIOServer(port: number, options?: ServerOptions): Server {
    const redis = this.app.get(Redis);
    const publisher = forAdapter(redis, { enableOfflineQueue: false });
    // Waits for Redis to come back, then subscribes again
    const subscriber = forAdapter(redis, { enableOfflineQueue: true, maxRetriesPerRequest: null });
    this.clients.push(publisher, subscriber);
    const server = super.createIOServer(port, {
      ...options,
      cors: { origin: this.origins },
      maxHttpBufferSize: 10_000,
    } as ServerOptions) as Server;
    server.adapter(createAdapter(publisher, subscriber));
    return server;
  }

  override async dispose() {
    for (const client of this.clients) client.disconnect();
    await super.dispose();
  }
}

/**
 * The Socket.io adapter ignores the promises of these commands. Without a handler, one failed
 * publish during a Redis outage would stop the whole API. Local customers still get the event.
 */
function forAdapter(redis: Redis, options: Parameters<Redis['duplicate']>[0]) {
  const client = redis.duplicate({ commandTimeout: undefined, ...options });
  client.on('error', () => {}); // already logged by the main connection
  const send = client.sendCommand.bind(client);
  client.sendCommand = (...args) => {
    const result: unknown = send(...args);
    if (result instanceof Promise) result.catch(() => {});
    return result;
  };
  return client;
}
