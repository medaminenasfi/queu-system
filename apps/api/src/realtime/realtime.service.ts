import { Injectable } from '@nestjs/common';
import type { Server } from 'socket.io';

export interface SocketUser {
  id: string;
  sessionId: string;
}
/** `user` is null for visitors without an account. */
type Authorize = (user: SocketUser | null, id: string) => Promise<boolean>;

/** Rooms are named `<kind>:<id>`. A kind nobody registered is always refused. */
@Injectable()
export class RealtimeService {
  private server?: Server;
  private readonly kinds = new Map<string, Authorize>();

  attach(server: Server) {
    this.server = server;
  }

  registerRoom(kind: string, authorize: Authorize) {
    this.kinds.set(kind, authorize);
  }

  async mayJoin(user: SocketUser | null, room: unknown) {
    const match = typeof room === 'string' && /^([a-z]+):([\w-]{1,64})$/.exec(room);
    if (!match) return false;
    return (await this.kinds.get(match[1]!)?.(user, match[2]!)) ?? false;
  }

  /** Call after the database transaction, never inside it. */
  emit(room: string, event: string, payload: unknown) {
    this.server?.to(room).emit(event, payload);
  }

  /** Access was removed: stop the live updates at once. */
  evict(userId: string, room: string) {
    this.server?.in(`user:${userId}`).socketsLeave(room);
  }

  /** The secret behind this room is no longer valid. */
  closeRoom(room: string) {
    this.server?.in(room).disconnectSockets(true);
  }

  disconnectUser(userId: string) {
    this.server?.in(`user:${userId}`).disconnectSockets(true);
  }

  disconnectSession(sessionId: string) {
    this.server?.in(`session:${sessionId}`).disconnectSockets(true);
  }
}
