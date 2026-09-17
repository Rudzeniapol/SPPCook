import type { IncomingMessage, Server } from 'node:http';
import type { Duplex } from 'node:stream';
import jwt from 'jsonwebtoken';
import { WebSocket, WebSocketServer } from 'ws';
import { env } from '../config/env.js';

/** Путь, по которому клиент открывает сокет: ws://host/ws?token=<JWT>. */
export const WS_PATH = '/ws';

const HEARTBEAT_MS = 30_000;

/** Сообщения, которые сервер отправляет в сокет. */
export type ServerEvent =
  | { type: 'connected'; unreadCount: number }
  | { type: 'notification'; payload: NotificationEvent }
  | { type: 'unread'; unreadCount: number };

export interface NotificationEvent {
  id: string;
  type: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
  recipeId: string | null;
  actor: { id: string; name: string } | null;
}

interface Client extends WebSocket {
  userId: string;
  isAlive: boolean;
}

/**
 * Реестр открытых WebSocket-соединений с группировкой по пользователю.
 *
 * У одного пользователя может быть несколько вкладок, поэтому на userId
 * приходится множество сокетов, и событие рассылается во все сразу.
 */
class NotificationHub {
  private wss: WebSocketServer | null = null;
  private clients = new Map<string, Set<Client>>();
  private heartbeat: NodeJS.Timeout | null = null;

  /** Подключает сокет-сервер к уже существующему HTTP-серверу. */
  attach(server: Server) {
    if (this.wss) return;

    // noServer: апгрейд обрабатываем вручную, чтобы отклонить запрос
    // без валидного токена ещё до рукопожатия.
    const wss = new WebSocketServer({ noServer: true });
    this.wss = wss;

    server.on('upgrade', (request, socket, head) => {
      if (this.pathOf(request) !== WS_PATH) return;

      const userId = this.authenticate(request);
      if (!userId) {
        socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }

      wss.handleUpgrade(request, socket as Duplex, head, (ws) => {
        this.register(ws as Client, userId);
      });
    });

    // Периодический ping: соединения, не ответившие pong, считаем мёртвыми.
    this.heartbeat = setInterval(() => {
      for (const sockets of this.clients.values()) {
        for (const client of sockets) {
          if (!client.isAlive) {
            client.terminate();
            continue;
          }
          client.isAlive = false;
          client.ping();
        }
      }
    }, HEARTBEAT_MS);
    this.heartbeat.unref();
  }

  /** Отправляет событие во все сокеты пользователя. Молча выходит, если он офлайн. */
  publish(userId: string, event: ServerEvent) {
    const sockets = this.clients.get(userId);
    if (!sockets?.size) return;

    const message = JSON.stringify(event);
    for (const client of sockets) {
      if (client.readyState === WebSocket.OPEN) client.send(message);
    }
  }

  /** Сколько соединений открыто у пользователя (используется в тестах и /api/health). */
  connectionsOf(userId: string): number {
    return this.clients.get(userId)?.size ?? 0;
  }

  async close() {
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.heartbeat = null;
    for (const sockets of this.clients.values()) {
      for (const client of sockets) client.close(1001, 'Server shutdown');
    }
    this.clients.clear();
    await new Promise<void>((resolve) => {
      if (!this.wss) return resolve();
      this.wss.close(() => resolve());
    });
    this.wss = null;
  }

  private register(client: Client, userId: string) {
    client.userId = userId;
    client.isAlive = true;

    let sockets = this.clients.get(userId);
    if (!sockets) {
      sockets = new Set();
      this.clients.set(userId, sockets);
    }
    sockets.add(client);

    client.on('pong', () => {
      client.isAlive = true;
    });

    client.on('close', () => {
      const bucket = this.clients.get(userId);
      bucket?.delete(client);
      if (bucket && bucket.size === 0) this.clients.delete(userId);
    });

    client.on('error', () => client.terminate());
  }

  private pathOf(request: IncomingMessage): string {
    return new URL(request.url ?? '/', 'http://localhost').pathname;
  }

  /**
   * Браузерный WebSocket не умеет задавать заголовки, поэтому JWT передаётся
   * query-параметром. Возвращает id пользователя или null.
   */
  private authenticate(request: IncomingMessage): string | null {
    const token = new URL(request.url ?? '/', 'http://localhost').searchParams.get('token');
    if (!token) return null;
    try {
      const decoded = jwt.verify(token, env.jwtSecret);
      if (typeof decoded === 'string' || !decoded.sub) return null;
      return String(decoded.sub);
    } catch {
      return null;
    }
  }
}

export const notificationHub = new NotificationHub();
