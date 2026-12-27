import {
  ConnectedSocket,
  MessageBody,
  type OnGatewayConnection,
  type OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { SessionService } from '../auth/session.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RealtimeService, type SocketUser } from './realtime.service.js';

type AppSocket = Socket<object, object, object, { user?: Promise<SocketUser | null> }>;

@WebSocketGateway()
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection {
  constructor(
    private readonly realtime: RealtimeService,
    private readonly sessions: SessionService,
    prisma: PrismaService,
  ) {
    realtime.registerRoom('business', async (user, businessId) => {
      if (!user) return false;
      const where = { userId_businessId: { userId: user.id, businessId } };
      return (await prisma.member.findUnique({ where })) !== null;
    });
  }

  afterInit(server: Server) {
    this.realtime.attach(server);
  }

  handleConnection(socket: AppSocket) {
    const { token } = socket.handshake.auth as { token?: unknown };
    socket.data.user = this.identify(socket, token);
  }

  @SubscribeMessage('subscribe')
  async subscribe(@ConnectedSocket() socket: AppSocket, @MessageBody() body: unknown) {
    const room = (body as { room?: unknown } | null)?.room;
    const user = (await socket.data.user) ?? null;
    if (!(await this.realtime.mayJoin(user, room))) return { ok: false };
    await socket.join(room as string);
    return { ok: true };
  }

  private async identify(socket: AppSocket, token: unknown): Promise<SocketUser | null> {
    const user = await this.sessions
      .authenticate(typeof token === 'string' ? token : undefined, 'realtime')
      .catch(() => null);
    if (user) await socket.join([`user:${user.id}`, `session:${user.sessionId}`]);
    return user;
  }
}
