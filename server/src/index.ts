import { env } from './config/env.js';
import { createApp } from './app.js';
import { prisma } from './lib/prisma.js';
import { notificationHub, WS_PATH } from './realtime/notification-hub.js';

const app = createApp();

const server = app.listen(env.port, () => {
  console.log(`RecipeHub API слушает http://localhost:${env.port}`);
  console.log(`WebSocket уведомлений: ws://localhost:${env.port}${WS_PATH}`);
});

// Сокет-сервер живёт на том же порту, что и HTTP: отдельный порт не нужен,
// апгрейд соединения обрабатывает хаб.
notificationHub.attach(server);

async function shutdown(signal: string) {
  console.log(`\n${signal}: останавливаю сервер...`);
  await notificationHub.close();
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
